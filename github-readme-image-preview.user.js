// ==UserScript==
// @name         GitHub README 图片预览
// @namespace    https://github.com/
// @version      1.2.0
// @description  在 GitHub 查看 README 时，点击图片在模态框中打开，支持缩放、旋转、拖动等操作，避免跳转到文件位置或新窗口打开
// @author       You
// @match        *://github.com/*
// @match        *://gist.github.com/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

(function () {
    'use strict';

    // 仅在这些容器内的图片才拦截（README / Issue / 评论 / Wiki 等都用 .markdown-body）
    const CONTAINER_SELECTOR = '.markdown-body';

    // 清理可能被反引号/空格包裹的 URL
    function cleanUrl(url) {
        if (!url) return '';
        return String(url).trim().replace(/^`+|`+$/g, '');
    }

    // 判断一个 URL 是否指向图片文件
    function isImageUrl(url) {
        url = cleanUrl(url);
        if (!url) return false;
        try {
            const u = new URL(url, location.href);
            // 路径以图片扩展名结尾
            if (/\.(png|jpe?g|gif|webp|bmp|svg|ico|avif)(\?|$|#)/i.test(u.pathname)) return true;
            // GitHub 图片代理域名（URL 中无扩展名，但实际是图片）
            if (/camo\.githubusercontent\.com$/i.test(u.hostname)) return true;
            if (/(^|\.)raw\.githubusercontent\.com$/i.test(u.hostname)) return true;
            if (/cloudflare_ipfs|cf-ipfs|ipfs\.io/i.test(u.hostname)) return true;
            return false;
        } catch (e) {
            return false;
        }
    }

    // 综合判断一个 <img> 是否为可预览的图片资源
    function imgIsPreviewable(img) {
        const src = cleanUrl(img.currentSrc || img.src);
        const canonical = cleanUrl(img.getAttribute('data-canonical-src') || '');
        return isImageUrl(src) || isImageUrl(canonical);
    }

    // ============ 模态框核心 ============
    let overlay, imgEl, toolbar, infoEl;
    let state = { scale: 1, rotation: 0, x: 0, y: 0 };
    let drag = { active: false, startX: 0, startY: 0, baseX: 0, baseY: 0 };

    function buildModal() {
        overlay = document.createElement('div');
        overlay.id = 'gh-img-preview-overlay';
        Object.assign(overlay.style, {
            position: 'fixed', inset: '0', zIndex: '2147483647',
            background: 'rgba(0,0,0,.85)',
            display: 'none', alignItems: 'center', justifyContent: 'center',
            cursor: 'zoom-in', userSelect: 'none', fontFamily: 'system-ui,sans-serif'
        });

        // 工具栏（底部居中、不透明）
        toolbar = document.createElement('div');
        Object.assign(toolbar.style, {
            position: 'absolute', bottom: '24px', left: '50%',
            transform: 'translateX(-50%)',
            display: 'flex', gap: '6px', alignItems: 'center',
            background: '#2b2b2b',  // 不透明背景
            padding: '10px 14px', borderRadius: '12px',
            boxShadow: '0 6px 24px rgba(0,0,0,.5)', color: '#fff', fontSize: '13px',
            maxWidth: '92vw',
            border: '1px solid rgba(255,255,255,.08)',
            zIndex: '10'  // 确保在图片之上
        });

        const mkBtn = (label, title, fn) => {
            const b = document.createElement('button');
            b.textContent = label;
            b.title = title;
            Object.assign(b.style, {
                background: 'rgba(255,255,255,.12)', color: '#fff',
                border: '1px solid rgba(255,255,255,.18)',
                borderRadius: '8px', padding: '6px 11px', cursor: 'pointer',
                fontSize: '14px', lineHeight: '1', minWidth: '34px',
                transition: 'background .15s'
            });
            b.addEventListener('mouseenter', () => b.style.background = 'rgba(255,255,255,.28)');
            b.addEventListener('mouseleave', () => b.style.background = 'rgba(255,255,255,.12)');
            b.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
            return b;
        };

        infoEl = document.createElement('span');
        Object.assign(infoEl.style, {
            padding: '0 10px', whiteSpace: 'nowrap', overflow: 'hidden',
            textOverflow: 'ellipsis', maxWidth: '280px', opacity: '.95',
            fontVariantNumeric: 'tabular-nums'
        });

        const sep = () => {
            const s = document.createElement('span');
            s.textContent = '|'; s.style.opacity = '.3';
            return s;
        };

        toolbar.append(
            mkBtn('＋', '放大', () => zoom(1.2)),
            mkBtn('－', '缩小', () => zoom(1 / 1.2)),
            infoEl,
            sep(),
            mkBtn('⟲', '向左旋转', () => rotate(-90)),
            mkBtn('⟳', '向右旋转', () => rotate(90)),
            mkBtn('1×', '重置 (恢复 100%)', reset),
            sep(),
            mkBtn('✕', '关闭 (Esc)', close)
        );

        // 图片
        imgEl = document.createElement('img');
        Object.assign(imgEl.style, {
            maxWidth: '90vw', maxHeight: '85vh',  // 给底部工具栏留空间
            transition: 'opacity .15s', cursor: 'grab',
            boxShadow: '0 8px 40px rgba(0,0,0,.6)', willChange: 'transform',
            zIndex: '1'  // 图片层级低于工具栏
        });
        imgEl.draggable = false;

        // 注意：toolbar 在 imgEl 之后加入，确保 DOM 顺序上 toolbar 在上层
        overlay.append(imgEl, toolbar);
        document.body.append(overlay);

        // 事件绑定
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) close();
        });

        imgEl.addEventListener('mousedown', (e) => {
            e.preventDefault();
            drag.active = true;
            drag.startX = e.clientX; drag.startY = e.clientY;
            drag.baseX = state.x; drag.baseY = state.y;
            imgEl.style.cursor = 'grabbing';
        });
        window.addEventListener('mousemove', (e) => {
            if (!drag.active) return;
            state.x = drag.baseX + (e.clientX - drag.startX);
            state.y = drag.baseY + (e.clientY - drag.startY);
            updateTransform();
        });
        window.addEventListener('mouseup', () => {
            if (drag.active) { drag.active = false; imgEl.style.cursor = 'grab'; }
        });

        imgEl.addEventListener('wheel', (e) => {
            e.preventDefault();
            zoom(e.deltaY < 0 ? 1.12 : 1 / 1.12);
        }, { passive: false });

        imgEl.addEventListener('dblclick', (e) => {
            e.stopPropagation();
            if (state.scale > 1.01) { state.scale = 1; state.x = 0; state.y = 0; }
            else { state.scale = 3; }
            updateTransform();
        });

        window.addEventListener('keydown', (e) => {
            if (overlay.style.display === 'none') return;
            if (e.key === 'Escape') close();
            else if (e.key === '+' || e.key === '=') zoom(1.2);
            else if (e.key === '-' || e.key === '_') zoom(1 / 1.2);
            else if (e.key === '0') reset();
            else if (e.key === 'ArrowLeft') rotate(-90);
            else if (e.key === 'ArrowRight') rotate(90);
        });
    }

    function updateTransform() {
        imgEl.style.transform =
            `translate(${state.x}px, ${state.y}px) rotate(${state.rotation}deg) scale(${state.scale})`;
        const sizeInfo = imgEl.naturalWidth
            ? `  ·  ${imgEl.naturalWidth}×${imgEl.naturalHeight}`
            : '';
        infoEl.textContent = `${Math.round(state.scale * 100)}%  ·  ${state.rotation}°${sizeInfo}`;
    }

    function zoom(factor) {
        const next = state.scale * factor;
        if (next < 0.1 || next > 30) return;
        state.scale = next;
        updateTransform();
    }

    function rotate(deg) {
        state.rotation = (state.rotation + deg) % 360;
        updateTransform();
    }

    function reset() {
        state = { scale: 1, rotation: 0, x: 0, y: 0 };
        updateTransform();
    }

    function open(src, alt) {
        if (!overlay) buildModal();
        state = { scale: 1, rotation: 0, x: 0, y: 0 };
        imgEl.style.opacity = '0';
        imgEl.src = src;
        imgEl.onload = () => {
            imgEl.style.opacity = '1';
            updateTransform();
        };
        imgEl.onerror = () => { infoEl.textContent = '图片加载失败'; };
        updateTransform();
        overlay.style.display = 'flex';
        document.body.style.overflow = 'hidden';
    }

    function close() {
        if (!overlay) return;
        overlay.style.display = 'none';
        imgEl.src = '';
        document.body.style.overflow = '';
    }

    // ============ 拦截点击 ============
    document.addEventListener('click', (e) => {
        const target = e.target;
        if (target.tagName !== 'IMG') return;

        // 必须在 markdown 容器内
        const container = target.closest(CONTAINER_SELECTOR);
        if (!container) return;

        // 跳过头像、徽章等小图标（小于 32px 的通常不是内容图）
        if (target.naturalWidth && target.naturalWidth < 32 && target.naturalHeight < 32) return;

        const src = cleanUrl(target.currentSrc || target.src);
        if (!src) return;

        const previewable = imgIsPreviewable(target);
        const parentA = target.closest('a');

        if (parentA) {
            const aHref = cleanUrl(parentA.href);
            const aIsImage = isImageUrl(aHref) || isImageUrl(target.getAttribute('data-canonical-src'));

            // 父级 a 指向图片资源 / 图片本身就是图片资源 / a 包裹的就是这张图（典型 README 放大图模式）
            if (aIsImage || previewable) {
                e.preventDefault();
                e.stopPropagation();
                open(src, target.alt);
                return;
            }
            // 父级 a 指向非图片外部站点（如徽章链接），放行原生跳转
            return;
        }

        // 无父级 a，但图片本身是图片资源 -> 拦截预览
        if (previewable) {
            e.preventDefault();
            e.stopPropagation();
            open(src, target.alt);
        }
    }, true);
})();
