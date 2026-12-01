// lazy-video.js
// IntersectionObserver + MutationObserver based lazy loader for <video data-lazy-video>
(function () {
    'use strict';

    const reducedMotionQuery = window.matchMedia
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;

    function shouldSkipAutoplay() {
        const prefersReduced = reducedMotionQuery ? reducedMotionQuery.matches : false;
        const saveData = Boolean(navigator.connection && navigator.connection.saveData);
        return prefersReduced || saveData;
    }

    function loadVideoSources(video) {
        if (video.dataset.videoLoaded === 'true') return false;
        const sources = video.querySelectorAll('source[data-src]');
        if (sources.length === 0) return false;

        sources.forEach((source) => {
            source.src = source.dataset.src;
            source.removeAttribute('data-src');
        });
        video.dataset.videoLoaded = 'true';
        video.load();
        return true;
    }

    function setupManualMode(video) {
        video.controls = true;
        video.setAttribute('controls', '');
        video.autoplay = false;
        video.removeAttribute('autoplay');
        if (!video.paused) {
            video.pause();
        }

        if (video.dataset.manualBound === 'true') return;
        video.dataset.manualBound = 'true';

        const loadAndPlayOnDemand = () => {
            if (video.dataset.videoLoaded !== 'true') {
                loadVideoSources(video);
                video.play().catch(() => {});
            }
        };

        video.addEventListener('play', loadAndPlayOnDemand);
        video.addEventListener('click', loadAndPlayOnDemand);
    }

    let io = null;
    const observedVideos = new Set();

    function getObserver() {
        if (io) return io;
        if (!('IntersectionObserver' in window)) return null;

        io = new IntersectionObserver(
            (entries) => {
                const skipAuto = shouldSkipAutoplay();
                entries.forEach((entry) => {
                    const video = entry.target;
                    if (skipAuto) {
                        setupManualMode(video);
                        return;
                    }

                    if (entry.isIntersecting) {
                        loadVideoSources(video);
                        const playPromise = video.play();
                        if (playPromise && typeof playPromise.catch === 'function') {
                            playPromise.catch(() => {});
                        }
                    } else if (!video.paused) {
                        video.pause();
                    }
                });
            },
            {
                root: null,
                rootMargin: '200px 0px',
                threshold: 0.01,
            }
        );

        return io;
    }

    function registerVideo(video) {
        if (!(video instanceof HTMLVideoElement)) return;
        if (observedVideos.has(video)) return;
        observedVideos.add(video);

        if (shouldSkipAutoplay()) {
            setupManualMode(video);
            return;
        }

        const observer = getObserver();
        if (observer) {
            observer.observe(video);
        } else {
            // Fallback for very old browsers without IntersectionObserver
            loadVideoSources(video);
            video.play().catch(() => {});
        }
    }

    function scanVideos(root) {
        if (!root) return;
        if (root instanceof HTMLVideoElement && root.hasAttribute('data-lazy-video')) {
            registerVideo(root);
            return;
        }
        if (typeof root.querySelectorAll !== 'function') return;
        root.querySelectorAll('video[data-lazy-video]').forEach(registerVideo);
    }

    function init() {
        scanVideos(document);

        if ('MutationObserver' in window && document.body) {
            const mo = new MutationObserver((mutations) => {
                for (const mutation of mutations) {
                    for (const node of mutation.addedNodes) {
                        if (node.nodeType === 1) {
                            scanVideos(node);
                        }
                    }
                }
            });
            mo.observe(document.body, { childList: true, subtree: true });
        }

        if (reducedMotionQuery && typeof reducedMotionQuery.addEventListener === 'function') {
            reducedMotionQuery.addEventListener('change', () => {
                if (shouldSkipAutoplay()) {
                    observedVideos.forEach((video) => {
                        if (io) io.unobserve(video);
                        setupManualMode(video);
                    });
                }
            });
        }
    }

    window.initLazyVideos = scanVideos;

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
