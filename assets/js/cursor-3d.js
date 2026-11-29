// cursor-3d.js — 커스텀 마우스 커서 (경량 네이티브 SVG 커서 / 3D WebGL 커서 전환 가능)
(function () {
    // 3D WebGL 커서 사용 여부 (나중에 다시 켜려면 true로 변경)
    const ENABLE_3D_CURSOR = false;

    // 모바일 기기 완벽 차단 (터치스크린 노트북 오작동 방지를 위해 UserAgent로만 체크)
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    if (isMobile) return;

    // =========================================================================
    // 1. 경량 네이티브 SVG 커서 (기본값: OS 하드웨어 커서라 끊김·스크롤바 가림 없음)
    // =========================================================================
    if (!ENABLE_3D_CURSOR || typeof THREE === 'undefined') {
        // 기본 포인터: RATS 톤에 맞춘 날렵한 화이트 + 시안 테두리 화살표 (핫스팟: 3, 2)
        const defaultCursorSvg =
            "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24'%3E" +
            "%3Cpath d='M3 2L19.5 11.2L12.4 13.1L9.6 20.5L3 2Z' fill='%23f8fafc' stroke='%2300d4ff' stroke-width='1.6' stroke-linejoin='round'/%3E" +
            "%3C/svg%3E";

        // 클릭 가능 요소 호버 포인터: 시안 채움 + 화이트 테두리 (핫스팟: 3, 2)
        const pointerCursorSvg =
            "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24'%3E" +
            "%3Cpath d='M3 2L19.5 11.2L12.4 13.1L9.6 20.5L3 2Z' fill='%2300d4ff' stroke='%23ffffff' stroke-width='1.6' stroke-linejoin='round'/%3E" +
            "%3C/svg%3E";

        const style = document.createElement('style');
        style.textContent = `
            @media (pointer: fine) {
                html, body {
                    cursor: url("${defaultCursorSvg}") 3 2, default;
                }
                a, button, label, select, summary,
                .nav-item, .more-card, .pill-item, .filter-chip,
                .experience-dot, .project-dot, .seminar-dot,
                .card-photo-btn, .card-photo-dot, .gallery-img,
                [role="button"] {
                    cursor: url("${pointerCursorSvg}") 3 2, pointer !important;
                }
                input[type="text"], input[type="email"], input[type="search"], textarea {
                    cursor: text !important;
                }
                .cursor-glow { display: none !important; }
            }
        `;
        document.head.appendChild(style);
        return;
    }

    // =========================================================================
    // 2. 3D WebGL 커서 (ENABLE_3D_CURSOR = true 일 때 활성화)
    // =========================================================================
    const style = document.createElement('style');
    style.textContent = `
        @media (pointer: fine) {
            html { cursor: auto; }
            body, body * { cursor: none !important; }
            .cursor-glow { display: none !important; }
        }
        @media (pointer: coarse) {
            #cursor-3d-wrapper, #cursor-3d-dot { display: none !important; }
        }
        #cursor-3d-dot.cursor-hidden,
        #cursor-3d-wrapper.cursor-hidden {
            opacity: 0 !important;
        }
        #cursor-3d-dot {
            position: fixed;
            top: 0;
            left: 0;
            width: 14px;
            height: 14px;
            pointer-events: none;
            z-index: 10001;
            will-change: transform;
        }
        #cursor-3d-dot::before {
            content: '';
            position: absolute;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: #fff;
            clip-path: polygon(0 0, 100% 0, 0 100%);
            filter: drop-shadow(0 0 5px rgba(0, 212, 255, 0.8));
            transition: background 0.2s ease, transform 0.2s ease, filter 0.2s ease;
            transform-origin: top left;
        }
        #cursor-3d-dot.hovering::before {
            background: #1d4ed8;
            filter: drop-shadow(0 0 8px rgba(29, 78, 216, 0.8));
            transform: scale(1.2);
        }
        #cursor-3d-dot.clicking::before {
            transform: scale(0.8);
        }
        #cursor-3d-wrapper {
            position: fixed;
            top: 0;
            left: 0;
            pointer-events: none;
            z-index: 10000;
            display: flex;
            align-items: center;
            will-change: transform;
        }
        #cursor-3d-canvas-container {
            width: 48px;
            height: 48px;
            position: relative;
            transition: transform 0.4s ease-out;
            transform-origin: top left;
        }
        #cursor-3d-text {
            opacity: 0;
            transform: translateX(-5px);
            transition: all 0.4s ease-out;
            color: #00d4ff;
            font-weight: 700;
            font-size: 0.85rem;
            margin-left: 8px;
            text-shadow: 0 0 10px rgba(0, 212, 255, 0.6);
            letter-spacing: 3px;
            white-space: nowrap;
            text-transform: uppercase;
        }
        #cursor-3d-wrapper.hovering #cursor-3d-canvas-container {
            transform: scale(1.15);
        }
        #cursor-3d-wrapper.hovering #cursor-3d-text {
            opacity: 1;
            transform: translateX(0);
        }
    `;
    document.head.appendChild(style);

    const dotEl = document.createElement('div');
    dotEl.id = 'cursor-3d-dot';
    document.body.appendChild(dotEl);

    const wrapper = document.createElement('div');
    wrapper.id = 'cursor-3d-wrapper';

    const canvasContainer = document.createElement('div');
    canvasContainer.id = 'cursor-3d-canvas-container';

    const textEl = document.createElement('div');
    textEl.id = 'cursor-3d-text';
    textEl.textContent = 'LINK!';

    wrapper.appendChild(canvasContainer);
    wrapper.appendChild(textEl);
    document.body.appendChild(wrapper);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
    camera.position.z = 4.5;

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(48, 48);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    canvasContainer.appendChild(renderer.domElement);

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.8);
    scene.add(ambientLight);

    const pointLight = new THREE.PointLight(0x00d4ff, 2.5);
    pointLight.position.set(2, 2, 3);
    scene.add(pointLight);

    let cursorModel = null;
    const material = new THREE.MeshPhongMaterial({
        color: 0x00d4ff,
        specular: 0xffffff,
        shininess: 150,
        wireframe: true,
        transparent: true,
        opacity: 0.9
    });

    const loader = new THREE.STLLoader();
    loader.load('assets/model/rats3d.stl', (geometry) => {
        geometry.center();
        geometry.computeBoundingBox();
        const bbox = geometry.boundingBox;
        const size = new THREE.Vector3();
        bbox.getSize(size);
        const maxDim = Math.max(size.x, size.y, size.z);
        const scale = 2.2 / maxDim;

        cursorModel = new THREE.Mesh(geometry, material);
        cursorModel.scale.set(scale, scale, scale);
        cursorModel.userData.baseScale = scale;
        cursorModel.rotation.x = -Math.PI / 6;
        scene.add(cursorModel);
    }, undefined, () => {
        const geo = new THREE.IcosahedronGeometry(1.2, 0);
        cursorModel = new THREE.Mesh(geo, material);
        cursorModel.userData.baseScale = 1.0;
        scene.add(cursorModel);
    });

    let mouseX = window.innerWidth / 2;
    let mouseY = window.innerHeight / 2;
    let cursorX = mouseX;
    let cursorY = mouseY;
    let isHovering = false;
    let isClicking = false;

    const setCursorHidden = (hidden) => {
        dotEl.classList.toggle('cursor-hidden', hidden);
        wrapper.classList.toggle('cursor-hidden', hidden);
    };

    document.addEventListener('mousemove', (e) => {
        mouseX = e.clientX;
        mouseY = e.clientY;
        const onScrollbar =
            mouseX >= document.documentElement.clientWidth ||
            mouseY >= document.documentElement.clientHeight ||
            mouseX < 0 || mouseY < 0;
        setCursorHidden(onScrollbar);
        dotEl.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0)`;
    }, { passive: true });

    const hoverSelectors = 'a, button, .nav-item, .more-card, .pill-item, [role="button"]';

    document.addEventListener('mouseover', (e) => {
        const target = e.target.closest(hoverSelectors);
        if (target) {
            isHovering = true;
            wrapper.classList.add('hovering');
            dotEl.classList.add('hovering');
            const href = target.getAttribute('href');
            textEl.textContent = (href && href.startsWith('#')) ? 'GO!' : 'LINK!';
            material.color.setHex(0x1d4ed8);
            pointLight.color.setHex(0x1d4ed8);
            textEl.style.color = '#1d4ed8';
            textEl.style.textShadow = '0 0 10px #1d4ed8, 0 0 20px #00d4ff';
        }
    });

    document.addEventListener('mouseout', (e) => {
        const target = e.target.closest(hoverSelectors);
        if (target) {
            isHovering = false;
            wrapper.classList.remove('hovering');
            dotEl.classList.remove('hovering');
            material.color.setHex(0x00d4ff);
            pointLight.color.setHex(0x00d4ff);
            textEl.style.color = '#00d4ff';
            textEl.style.textShadow = '0 0 10px #00d4ff, 0 0 20px #a855f7';
        }
    });

    const setClicking = (state) => {
        isClicking = state;
        dotEl.classList.toggle('clicking', state);
    };
    document.addEventListener('mousedown', () => setClicking(true));
    document.addEventListener('mouseup', () => setClicking(false));
    window.addEventListener('blur', () => { setClicking(false); setCursorHidden(true); });
    document.addEventListener('mouseleave', () => { setClicking(false); setCursorHidden(true); });
    document.addEventListener('dragend', () => setClicking(false));

    const clock = new THREE.Clock();

    function animate3D() {
        requestAnimationFrame(animate3D);
        cursorX += (mouseX - cursorX) * 0.15;
        cursorY += (mouseY - cursorY) * 0.15;
        wrapper.style.transform = `translate3d(${cursorX}px, ${cursorY}px, 0)`;

        const dt = clock.getDelta();
        if (cursorModel) {
            cursorModel.rotation.y += dt * (isHovering ? 3.0 : 1.5);
            cursorModel.rotation.x += dt * (isHovering ? 1.5 : 0.8);
            cursorModel.rotation.z += dt * (isHovering ? 0.5 : 0.2);

            const baseScale = cursorModel.userData.baseScale || 1.0;
            const targetScale = isClicking ? baseScale * 0.6 : baseScale;
            cursorModel.scale.x += (targetScale - cursorModel.scale.x) * 0.3;
            cursorModel.scale.y += (targetScale - cursorModel.scale.y) * 0.3;
            cursorModel.scale.z += (targetScale - cursorModel.scale.z) * 0.3;
        }
        renderer.render(scene, camera);
    }

    animate3D();
})();
