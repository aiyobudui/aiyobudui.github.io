// 背景音乐播放器（单按钮：播放 / 暂停）
// 规则：
//   1. 页面加载完成后再拉取列表并尝试自动播放（不拖慢首屏）
//   2. 用户手动暂停后记住状态，下次访问保持暂停
//   3. 曲目列表发生变化（换了新音乐）时忽略暂停状态，自动播放
//   4. 状态跨路由保持（docsify 单页应用，audio 不会重建）
//   5. 浏览器只允许「静音」自动播放：先静音开播，用户首次交互后再出声
(function () {
    var STORAGE_KEY = 'bgm-paused';
    var SIGNATURE_KEY = 'bgm-signature';
    var LIST_URL = '/assets/mp3/playlist.json';
    var BASE = '/assets/mp3/';

    var tracks = [];
    var index = 0;
    var player = null;
    var button = null;
    var pendingUnmute = false;

    var audio = new Audio();
    // 只在真正需要播放时设置 src；设置后允许提前缓冲，点击播放能更快出声
    audio.preload = 'auto';
    audio.volume = 0.6;
    audio.id = 'bgmAudio';
    audio.setAttribute('aria-hidden', 'true');
    audio.style.display = 'none';

    function readFlag(key) {
        try { return localStorage.getItem(key); } catch (e) { return null; }
    }

    function writeFlag(key, value) {
        try {
            if (value === null) localStorage.removeItem(key);
            else localStorage.setItem(key, value);
        } catch (e) { /* 隐私模式下忽略 */ }
    }

    function render() {
        if (!player) return;
        var playing = !audio.paused;
        player.classList.toggle('is-playing', playing);
        button.setAttribute('aria-label', playing ? '暂停背景音乐' : '播放背景音乐');
        button.setAttribute('aria-pressed', playing ? 'true' : 'false');
    }

    function loadTrack(i) {
        index = (i + tracks.length) % tracks.length;
        audio.src = BASE + encodeURIComponent(tracks[index]);
        render();
    }

    function play() {
        if (!tracks.length) return;
        if (!audio.src) loadTrack(index);
        var p = audio.play();
        if (p && typeof p.catch === 'function') {
            // 浏览器拦截自动播放时静默失败，按钮保持「播放」状态
            p.catch(function () { render(); });
        }
    }

    function toggle() {
        if (!tracks.length) return;
        if (audio.paused) {
            writeFlag(STORAGE_KEY, null);
            // 点击是用户手势，可以直接带声播放
            audio.muted = false;
            pendingUnmute = false;
            play();
        } else {
            audio.pause();
            writeFlag(STORAGE_KEY, '1');
        }
    }

    /* 首次交互：把静音自动播放切换成有声 */
    function removeGestureListeners() {
        document.removeEventListener('pointerdown', onFirstGesture, true);
        document.removeEventListener('touchstart', onFirstGesture, true);
        document.removeEventListener('keydown', onFirstGesture, true);
    }

    function onFirstGesture(e) {
        if (!pendingUnmute) return;
        pendingUnmute = false;
        removeGestureListeners();

        // 点在播放按钮上：交给按钮的 click 处理，避免「刚出声又被暂停」
        if (button && button.contains(e.target)) {
            audio.muted = false;
            return;
        }

        audio.muted = false;
        if (audio.paused) {
            // 静音自动播放也被拦截了：此时已有用户手势，直接带声从头播
            if (audio.currentTime > 0) audio.currentTime = 0;
            play();
        } else {
            // 正在静音播放：从头开始，让用户听到完整开头
            try { audio.currentTime = 0; } catch (err) { /* 忽略 */ }
        }
    }

    function buildUI() {
        player = document.createElement('div');
        player.className = 'bgm-player';
        player.setAttribute('role', 'region');
        player.setAttribute('aria-label', '背景音乐');

        // 用 div 而不是原生 button：避免浏览器/扩展给 button 套默认底色（会变成白圆）
        button = document.createElement('div');
        button.className = 'bgm-player__btn';
        button.setAttribute('role', 'button');
        button.setAttribute('tabindex', '0');
        button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' +
            '<path class="bgm-icon-play" d="M9.2 5.4v13.2a1.1 1.1 0 0 0 1.68.94l10.1-6.6a1.1 1.1 0 0 0 0-1.88l-10.1-6.6A1.1 1.1 0 0 0 9.2 5.4z"></path>' +
            '<path class="bgm-icon-pause" d="M7.4 5.2h3.2a1 1 0 0 1 1 1v11.6a1 1 0 0 1-1 1H7.4a1 1 0 0 1-1-1V6.2a1 1 0 0 1 1-1zm6 0h3.2a1 1 0 0 1 1 1v11.6a1 1 0 0 1-1 1h-3.2a1 1 0 0 1-1-1V6.2a1 1 0 0 1 1-1z"></path>' +
            '</svg>';
        button.addEventListener('click', toggle);
        button.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                toggle();
            }
        });

        player.appendChild(button);
        document.body.appendChild(player);
        document.body.appendChild(audio);

        audio.addEventListener('play', render);
        audio.addEventListener('pause', render);
        audio.addEventListener('ended', function () {
            loadTrack(index + 1);
            play();
        });

        render();
    }

    function init() {
        fetch(LIST_URL, { cache: 'no-store' })
            .then(function (r) { return r.ok ? r.json() : null; })
            .then(function (data) {
                if (!data) return;
                tracks = (data.tracks || []).filter(function (n) { return typeof n === 'string' && n; });

                if (!tracks.length) {
                    var stale = document.querySelector('.bgm-player');
                    if (stale) stale.parentNode.removeChild(stale);
                    return;
                }

                // 列表变化说明换了新音乐：清掉暂停偏好，重新自动播放
                var signature = tracks.join('|');
                var isNewMusic = readFlag(SIGNATURE_KEY) !== signature;
                writeFlag(SIGNATURE_KEY, signature);
                if (isNewMusic) writeFlag(STORAGE_KEY, null);

                buildUI();

                var pausedByUser = readFlag(STORAGE_KEY) === '1';
                if (!pausedByUser) {
                    // 浏览器只允许静音自动播放：先静音开播，首次交互后出声
                    audio.muted = true;
                    pendingUnmute = true;
                    loadTrack(0);
                    play();
                    document.addEventListener('pointerdown', onFirstGesture, true);
                    document.addEventListener('touchstart', onFirstGesture, true);
                    document.addEventListener('keydown', onFirstGesture, true);
                }
            })
            .catch(function () { /* 列表缺失或网络异常时静默 */ });
    }

    // 等页面加载完成（含图片、字体）后再初始化，避免影响首屏
    function scheduleInit() {
        setTimeout(init, 0);
    }

    if (document.readyState === 'complete') {
        scheduleInit();
    } else {
        window.addEventListener('load', scheduleInit);
    }
})();
