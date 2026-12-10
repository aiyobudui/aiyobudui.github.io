// site.js — 站点自定义脚本（合并自 index.html 内联块，由 index.html 末尾 <script src> 引入）
// 引入时 Docsify 已加载、DOMContentLoaded 尚未触发，故 hooks 注册与事件监听均正常。

// 1. 手机菜单

function isMobileDevice() {
    return window.innerWidth <= 767 || /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
}

function toggleMobileNav() {
    requestAnimationFrame(function () {
        var mobileNav = document.querySelector('.mobile-nav');
        if (mobileNav) {
            if (isMobileDevice()) {
                mobileNav.classList.add('force-show');
                document.body.style.paddingBottom = mobileNav.offsetHeight + 'px';
            } else {
                mobileNav.classList.remove('force-show');
                document.body.style.paddingBottom = '';
            }
        }
    });
}

window.addEventListener('load', toggleMobileNav);
window.addEventListener('resize', function () {
    setTimeout(toggleMobileNav, 100);
});
window.addEventListener('pageshow', toggleMobileNav);

// 2. 正文内「本页目录」：由 hook.doneEach 调用，抓取 h2 生成目录卡片
// 兼容 hash / history 两种路由：返回不含查询参数的路由路径（如 /zh-cn/dashang）
function getRoutePath() {
    var hash = (location.hash || '').replace(/^#/, '');
    if (hash.charAt(0) === '/') return hash.split('?')[0];
    var path = location.pathname.replace(/\/index\.html$/i, '/');
    return path || '/';
}

function buildInContentToc() {
    if (isMobileDevice()) return; // 手机端不显示：侧边栏主导航已足够，避免挤占正文
    if (document.body.classList.contains('has-video-bg')) return; // 首页是链接页，不需要「本页目录」

    var old = document.querySelector('.in-content-toc');
    if (old && old.parentNode) old.parentNode.removeChild(old);

    var section = document.querySelector('.content .markdown-section') || document.querySelector('.markdown-section');
    if (!section) return;

    var headings = section.querySelectorAll('h2'); // 只抓取 h2（需求：标题2）
    if (headings.length < 2) return; // 少于 2 个 h2 不显示目录

    var base = getRoutePath();

    var toc = document.createElement('nav');
    toc.className = 'in-content-toc';
    toc.setAttribute('aria-label', '本页目录');

    var title = document.createElement('div');
    title.className = 'in-content-toc__title';
    title.textContent = '本页目录';
    toc.appendChild(title);

    var ul = document.createElement('ul');
    headings.forEach(function (h) {
        if (!h.id) return;
        var li = document.createElement('li');
        var a = document.createElement('a');
        a.href = base + '?id=' + h.id;
        a.textContent = h.textContent;
        a.setAttribute('data-id', h.id);
        a.addEventListener('click', function (e) {
            // 左键平滑滚动到标题；保留中键/新标签打开行为
            if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            e.preventDefault();
            var target = document.getElementById(h.id);
            if (target) {
                // 统一走锚点系统：瞬时到位 + 落点稳定 + 左侧色条高亮。
                if (typeof seekTargetAnchor === 'function') {
                    seekTargetAnchor(target, true);
                } else {
                    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
                if (history.replaceState) history.replaceState(null, '', base + '?id=' + h.id);
            }
        });
        li.appendChild(a);
        ul.appendChild(li);
    });
    toc.appendChild(ul);

    var h1 = section.querySelector('h1');
    if (h1 && h1.parentNode === section) {
        h1.insertAdjacentElement('afterend', toc);
    } else {
        section.insertAdjacentElement('afterbegin', toc);
    }
}

// 2.5 中等宽度下悬浮 TOC 的展开/收起（768px–1599px 点击按钮展开，点标题或外部收起）
document.addEventListener('click', function (e) {
    var toc = document.querySelector('.in-content-toc');
    if (!toc) return;

    // 非悬浮区间：确保不残留 is-open
    if (window.innerWidth < 768 || window.innerWidth >= 1600) {
        toc.classList.remove('is-open');
        return;
    }

    if (toc.contains(e.target)) {
        var title = toc.querySelector('.in-content-toc__title');
        var clickedTitle = title && (e.target === title || title.contains(e.target));
        if (toc.classList.contains('is-open')) {
            // 展开状态下点标题则收起；点链接由链接自己的监听器处理，这里不干预
            if (clickedTitle) {
                toc.classList.remove('is-open');
                e.preventDefault();
            }
        } else {
            toc.classList.add('is-open');
            e.preventDefault();
        }
    } else {
        toc.classList.remove('is-open');
    }
});

// 4. 手机端底部导航栏交互
document.addEventListener('DOMContentLoaded', function () {
    function updateActiveNav() {
        // 兼容 hash / history 路由：统一从 getRoutePath() 取路由前缀再高亮底部导航
        var routePath = getRoutePath();
        var hash = routePath.replace(/^\//, ''); // 'zh-cn/dashang'

        var navItems = document.querySelectorAll('.mobile-nav-item[data-path]');
        navItems.forEach(function (item) {
            var p = (item.getAttribute('data-path') || '').replace(/^\//, '');
            var active = (hash === '' || hash === p);
            if (active) {
                item.classList.add('active');
            } else {
                item.classList.remove('active');
            }
        });
    }

    updateActiveNav();

    window.addEventListener('popstate', updateActiveNav);
    window.addEventListener('hashchange', updateActiveNav);
});

// 5. 站点运行时间统计

function calculateRunTime() {
    var startDate = new Date(2024, 3, 3, 21, 0, 0);
    var now = new Date();
    var diff = now - startDate;

    var seconds = Math.floor(diff / 1000) % 60;
    var minutes = Math.floor(diff / (1000 * 60)) % 60;
    var hours = Math.floor(diff / (1000 * 60 * 60)) % 24;
    var days = Math.floor(diff / (1000 * 60 * 60 * 24));
    var years = Math.floor(days / 365);
    var remainingDays = days % 365;
    return {
        years: years,
        days: remainingDays,
        hours: hours,
        minutes: minutes,
        seconds: seconds
    };
}

function updateSiteTime() {
    var timeInfo = calculateRunTime();
    var timeElement = document.getElementById("sitetime");

    if (timeElement) {
        timeElement.innerHTML = '本网站已运行 ' + timeInfo.years + '年 ' + timeInfo.days + '天 ' + timeInfo.hours + '时 ' + timeInfo.minutes + '分 ' + timeInfo.seconds + '秒';
    }
}

var siteTimeInterval = setInterval(updateSiteTime, 1000);

if (document.readyState === "complete") {
    updateSiteTime();
} else {
    window.addEventListener("load", function () {
        updateSiteTime();
    });
}

window.addEventListener('beforeunload', function () {
    clearInterval(siteTimeInterval);
});

// 左侧栏默认折叠：首次进站收起，用户手动开合后不再干预
function initSidebarDefaultCollapsed() {
    if (window.__sidebarDefaultInit) return;
    window.__sidebarDefaultInit = true;

    // 点击折叠按钮 / 按 \ 快捷键都算用户主动操作，此后保持用户选择
    document.addEventListener('click', function (e) {
        if (e.target.closest && e.target.closest('button.sidebar-toggle')) {
            window.__sidebarUserToggled = true;
            syncSidebarUserOpened();
        }
    }, true);
    document.addEventListener('keydown', function (e) {
        if (e.key === '\\') {
            window.__sidebarUserToggled = true;
            syncSidebarUserOpened();
        }
    }, true);
}

// 用户操作后，把真实开合状态同步到 body 类（CSS 用它放行侧边栏，避免刷新时先闪一下）
function syncSidebarUserOpened() {
    setTimeout(function () {
        var sb = document.querySelector('.sidebar');
        document.body.classList.toggle('sidebar-user-opened', !!(sb && sb.classList.contains('show')));
    }, 0);
}

function applySidebarDefaultCollapsed() {
    initSidebarDefaultCollapsed();
    if (window.__sidebarUserToggled) return;

    var sidebar = document.querySelector('.sidebar');
    if (!sidebar) return;

    sidebar.classList.remove('show');

    var toggle = document.querySelector('button.sidebar-toggle');
    if (toggle) {
        toggle.setAttribute('aria-expanded', 'false');
        var inner = toggle.querySelector('.sidebar-toggle-button');
        if (inner) inner.setAttribute('aria-label', 'Show primary navigation');
    }
}

// 首页（防失联链接页）启用全屏视频背景：其余路由隐藏并暂停，避免后台持续解码
function applyHomeVideoBackground() {
    var path = getRoutePath();
    var isHome = (path === '/' || path === '/home' || path === '/home.md');

    document.body.classList.toggle('has-video-bg', isHome);

    var video = document.getElementById('pageBgVideo');
    if (!video) return;

    if (isHome) {
        // 移动端省电模式/策略可能拒绝自动播放：静默失败，背景保持纯色兜底
        var playing = video.play();
        if (playing && typeof playing.catch === 'function') {
            playing.catch(function () {});
        }
    } else {
        video.pause();
    }
}

// 取出当前锚点 ?id= 的目标 id（hash 路由在 hash 里，history 路由在查询串里）；没有则返回 null
function routeAnchorId() {
    var raw = '';
    var hash = location.hash || '';
    var qIdx = hash.indexOf('?id=');
    if (qIdx >= 0) raw = hash.slice(qIdx + 4);
    if (!raw && location.search) {
        try {
            raw = new URLSearchParams(location.search).get('id') || '';
        } catch (e) { raw = ''; }
    }
    if (!raw) return null;
    try { return decodeURIComponent(raw); } catch (e) { return raw; }
}

// 目标标题跳转后的视觉高亮：
// docsify 核心只负责把标题滚进视口，不做任何标记 → 用户看不出「跳到哪了」。
// 这里给目标标题（或其外层 callout/blockquote）加 .anchor-flash 类，
// 用左侧色条 + 浅蓝底 + 轻微左移动画提示位置，约 2.6s 后自动淡出并移除。
// 高亮元素优先取标题所在的行内块容器（h4 本身很窄且是 block，直接着色会显得突兀）。
var ANCHOR_FLASH_MS = 2600;

function clearAnchorFlash() {
    clearTimeout(window.__anchorFlashTimer);
    window.__anchorFlashTimer = null;
    var old = document.querySelectorAll('.anchor-flash');
    for (var i = 0; i < old.length; i++) old[i].classList.remove('anchor-flash');
}

function flashRouteAnchor(el) {
    if (!el) return;
    // 首页主标题（对酒当歌分享）不做高亮：
    // 高亮样式是「蓝字 + 左侧色条」，套在整页大标题上会看起来像样式错乱。
    if (el.tagName === 'H1' && document.body.classList.contains('has-video-bg')) {
        clearAnchorFlash();
        return;
    }
    // 先整体清场：既移除旧高亮，也取消上一轮尚未到期的淡出定时器。
    // 否则连续点击第二个结果时，第一个的定时器会把新加的高亮一起摘掉（实测 flash=0）。
    clearAnchorFlash();
    // 标题自身足够短且是块级，直接高亮标题行；若标题在 callout/blockquote 内则高亮整块更醒目
    var box = el.closest('blockquote, .callout, .markdown-section > ul > li > p') || el;
    box.classList.add('anchor-flash');
    // 重启动画：强制 reflow，保证连续跳转同一标题也会重播动画
    void box.offsetWidth;
    window.__anchorFlashTimer = setTimeout(function () {
        window.__anchorFlashTimer = null;
        var cur = document.querySelectorAll('.anchor-flash');
        for (var j = 0; j < cur.length; j++) cur[j].classList.remove('anchor-flash');
    }, ANCHOR_FLASH_MS);
}

// 滚动到当前 ?id= 目标标题并高亮它。
// 站点 auto2top:false 下，docsify 核心只在 source==='navigate' 时滚动，
// 把目标标题精确停到视口顶部下方 anchorOffset 处（用绝对坐标，不依赖 scrollIntoView）。
// 关键：必须用「瞬时」跳转而非 behavior:'smooth'——
// 页面内容可能在定位后继续变化（如 TOC 注入），平滑滚动会让终点不断偏移，
// 结果是滚动被"甩"在原地、标题停在视口外。
// 瞬时跳转则一次性到位，随后发生的变化只会影响目标「下方」的内容，落点稳定。
function scrollAnchorToTop(el) {
    var margin = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
    var y = el.getBoundingClientRect().top + window.pageYOffset - margin;
    // 目标靠近文档末尾时无解：即使滚到底也停不到顶部（这是正常边界，不是 bug）。
    // 此时显式滚到底，保证目标落在视口内可见，而不是停在中途。
    var maxY = document.documentElement.scrollHeight - window.innerHeight;
    var target = Math.max(0, Math.round(y));
    if (target > maxY) target = Math.max(0, maxY);
    window.scrollTo(0, target);
}

// 首屏加载 / history 回退 / 页面高度收缩后都可能「没滚到位」→ 这里统一兜底。
// force=true：无视当前位置强制滚到标题（用于点击正文内 TOC 等明确跳转）；
// force=false：仅当标题不在视口内时才滚动（避免打断用户手动滚动）。
function seekRouteAnchor(force) {
    var id = routeAnchorId();
    if (!id) return;
    var el = document.getElementById(id);
    if (!el) return;
    seekTargetAnchor(el, force);
}

// 对「已知元素」执行锚点定位 + 高亮（正文内 TOC 等跳转共用同一条路径）。
function seekTargetAnchor(el, force) {
    if (!el) return;
    var rect = el.getBoundingClientRect();
    var vh = window.innerHeight || document.documentElement.clientHeight;
    var inView = rect.top >= 0 && rect.top < vh * 0.6;
    if (force || !inView) {
        scrollAnchorToTop(el);
        // 核心自带的 smooth 滚动（core #S 方法）与页面高度收缩可能在此后把落点带偏，
        // 连续校正几次直到稳定；用户一旦主动滚动（wheel/touch/keydown）立即停止校正。
        scheduleAnchorCorrection(el);
    }
    flashRouteAnchor(el);
}

// 落点稳定器：目标上方的页面内容变化会改变文档高度，
// 会把已经滚好的目标往上/往下顶偏。这里在若干帧内反复把目标对回视口顶部，
// 直到连续两次测量一致；用户任何主动滚动行为都会立即取消（不打断用户）。
function scheduleAnchorCorrection(el) {
    var targetId = el.id;
    var tries = 0;
    var lastTop = null;
    var cancelled = false;

    // 上一轮遗留的 cancel 监听必须清掉：它们用 { once:true } 注册，
    // 若这一轮没人再踩它们，就会一直挂在 window 上，
    // 到了下一轮被触发时反而把「新一轮」的校正提前取消（连续点击时 flash/落点异常的真凶之一）。
    if (window.__anchorCorrectionCancel) {
        window.__anchorCorrectionCancel();
    }

    function cancel() { cancelled = true; }
    var events = ['wheel', 'touchstart', 'keydown'];
    events.forEach(function (ev) {
        window.addEventListener(ev, cancel, { passive: true });
    });
    // 暴露一个「解绑 + 标记取消」的句柄，供下一轮调用时先清理自己
    window.__anchorCorrectionCancel = function () {
        cancelled = true;
        events.forEach(function (ev) {
            window.removeEventListener(ev, cancel);
        });
        window.__anchorCorrectionCancel = null;
    };
    var detach = window.__anchorCorrectionCancel;

    function step() {
        if (cancelled) { detach(); return; }
        // 路由已变（用户切到别的页）→ 停止
        if (routeAnchorId() === null) { detach(); return; }
        var cur = document.getElementById(targetId);
        if (!cur) { detach(); return; }
        var margin = parseFloat(getComputedStyle(cur).scrollMarginTop) || 0;
        var top = Math.round(cur.getBoundingClientRect().top);
        // 目标已进入「顶部附近」且连续两帧不动 → 稳定，收工
        if (Math.abs(top - margin) <= 4) {
            if (lastTop !== null && Math.abs(top - lastTop) <= 1) { detach(); return; }
        }
        lastTop = top;
        // 距期望落点超过 4px → 校正（撞底时 scrollAnchorToTop 内部会夹到 maxY）
        if (Math.abs(top - margin) > 4) scrollAnchorToTop(cur);
        if (++tries < 20) requestAnimationFrame(step); else detach();
    }
    requestAnimationFrame(step);
}

