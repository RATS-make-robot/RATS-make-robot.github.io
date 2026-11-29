// floating-gallery.js

document.addEventListener('DOMContentLoaded', () => {
    const galleryContainer = document.getElementById('hero-floating-gallery');
    if (!galleryContainer) return;

    // Fetch images from both YAMLs
    Promise.all([
        fetch('assets/data/projects.yaml').then(res => res.text()).catch(() => ''),
        fetch('assets/data/seminars.yaml').then(res => res.text()).catch(() => '')
    ]).then(([projectsYaml, seminarsYaml]) => {
        let imageUrls = [];

        try {
            if (projectsYaml) {
                const pData = jsyaml.load(projectsYaml);
                if (pData && pData.projects) {
                    pData.projects.forEach(p => {
                        if (p.image && !p.image.toLowerCase().endsWith('.gif')) imageUrls.push(p.image);
                    });
                }
            }
            if (seminarsYaml) {
                const sData = jsyaml.load(seminarsYaml);
                if (sData && sData.seminars) {
                    sData.seminars.forEach(s => {
                        if (s.image && !s.image.toLowerCase().endsWith('.gif')) imageUrls.push(s.image);
                    });
                }
            }
        } catch (e) {
            console.error("Error parsing YAML for gallery", e);
        }

        // 중복 제거 및 부족하면 더미 채우기 (최소 10장)
        imageUrls = [...new Set(imageUrls)];
        if (imageUrls.length === 0) return;

        // 랜덤하게 최대 15개 선택 (중복 불가 — 셔플 후 슬라이스)
        const targetCount = 15;
        // Fisher-Yates 셔플
        for (let i = imageUrls.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [imageUrls[i], imageUrls[j]] = [imageUrls[j], imageUrls[i]];
        }
        const selectedImages = imageUrls.slice(0, Math.min(targetCount, imageUrls.length));

        const images = [];

        // 화면(뷰포트) 크기에 맞춘 레이아웃 값 계산
        // - 브라우저를 크게 확대하거나 화면이 좁으면 CSS 뷰포트가 작아지므로
        //   고정 px 크기 그대로 두면 사진이 화면을 크게 덮어버림 → 비율로 축소
        function getLayout() {
            const w = window.innerWidth;
            const h = window.innerHeight;
            const shortSide = Math.min(w, h);
            // 짧은 변 800px 이상이면 원래 크기, 그보다 작으면 비례 축소 (최소 30%)
            const scale = Math.min(1, Math.max(0.3, shortSide / 800));
            // 좁은 화면일수록 사진 개수 줄이기
            const count = w < 480 ? 6 : (w < 768 ? 9 : targetCount);
            // 좁은 화면에서는 글자와 겹치기 쉬우므로 더 흐리게
            const opacityMul = w < 768 ? 0.6 : 1;
            return { scale, count, opacityMul };
        }

        function applyLayout() {
            const { scale, count, opacityMul } = getLayout();
            images.forEach((item, i) => {
                const visible = i < count;
                item.el.style.display = visible ? '' : 'none';
                if (!visible) return;
                const size = item.baseSize * scale;
                item.el.style.width = `${size}px`;
                item.el.style.height = `${size * 0.75}px`;
                if (item.shown) {
                    item.el.style.opacity = (item.baseOpacity * opacityMul).toString();
                }
            });
        }

        selectedImages.forEach((url, i) => {
            const img = document.createElement('img');
            img.src = url;
            img.className = 'gallery-img';
            
            // Random properties (Avoid center area to not block 3D logo)
            const baseSize = 120 + Math.random() * 80; // 기준 120px ~ 200px (화면 크기에 따라 축소)
            
            let posX, posY;
            // 3D 로고(중앙 30% ~ 70% 영역) 피하기 로직
            do {
                posX = Math.random() * 85; // 0% ~ 85%
                posY = Math.random() * 85; // 0% ~ 85%
            } while (posX > 25 && posX < 75 && posY > 25 && posY < 75);
            
            const initialRotZ = (Math.random() - 0.5) * 60; // -30 to 30 deg
            const initialRotY = (Math.random() - 0.5) * 40; // -20 to 20 deg
            const initialRotX = (Math.random() - 0.5) * 40; // -20 to 20 deg
            
            const parallaxSpeed = 0.2 + Math.random() * 0.6; // 0.2 to 0.8
            const rotationSpeed = (Math.random() - 0.5) * 0.1; // -0.05 to 0.05
            
            img.style.left = `${posX}%`;
            img.style.top = `${posY}%`;
            
            // Save metadata for scroll animation
            const item = {
                el: img,
                baseSize: baseSize,
                baseOpacity: 0.2 + Math.random() * 0.5, // 반투명하게 (텍스트 방해 방지)
                shown: false,
                initZ: initialRotZ,
                initY: initialRotY,
                initX: initialRotX,
                speed: parallaxSpeed,
                rotSpeed: rotationSpeed
            };
            images.push(item);
            
            // Fade in after random delay
            setTimeout(() => {
                item.shown = true;
                img.style.opacity = (item.baseOpacity * getLayout().opacityMul).toString();
            }, 100 * i);
            
            galleryContainer.appendChild(img);
        });

        applyLayout();

        // 창 크기 변경 / 브라우저 확대·축소 시 다시 계산
        let resizeTicking = false;
        window.addEventListener('resize', () => {
            if (resizeTicking) return;
            resizeTicking = true;
            requestAnimationFrame(() => {
                applyLayout();
                resizeTicking = false;
            });
        });

        // Scroll Animation Logic (스크롤 중일 때만 실행, 정지 상태에서는 루프 중단)
        let currentScroll = window.scrollY || 0;
        let targetScroll = currentScroll;
        let rafId = null;

        function renderTransforms() {
            images.forEach(item => {
                if (item.el.style.display === 'none') return;
                const yOffset = -currentScroll * item.speed;
                const rotZ = item.initZ + (currentScroll * item.rotSpeed);
                const rotY = item.initY + (currentScroll * item.rotSpeed * 0.5);
                const rotX = item.initX + (currentScroll * item.rotSpeed * 0.5);

                item.el.style.transform = `translate3d(0, ${yOffset}px, 0) rotateX(${rotX}deg) rotateY(${rotY}deg) rotateZ(${rotZ}deg)`;
            });
        }

        function animate() {
            const diff = targetScroll - currentScroll;
            if (Math.abs(diff) < 0.2) {
                currentScroll = targetScroll;
                renderTransforms();
                rafId = null;
                return;
            }
            currentScroll += diff * 0.1;
            renderTransforms();
            rafId = requestAnimationFrame(animate);
        }

        window.addEventListener('scroll', () => {
            targetScroll = window.scrollY;
            // Hero 섹션이 화면 밖으로 완전히 벗어난 경우 불필요한 갱신 생략
            if (targetScroll > window.innerHeight * 1.6 && currentScroll > window.innerHeight * 1.6) {
                return;
            }
            if (!rafId) {
                rafId = requestAnimationFrame(animate);
            }
        }, { passive: true });

        // 초기 위치 1회 반영
        renderTransforms();
    });
});
