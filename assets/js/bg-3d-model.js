/* Global THREE is loaded via CDN in index.html */

/* =========================================================================
   [사용자 설정 가이드]
   1. STL 파일을 교체하려면:
      - 'assets/models/' 폴더에 새로운 .stl 파일을 넣으세요.
      - 아래 CONFIG 객체의 'modelPath' 값을 해당 파일 경로로 수정하세요.
      
   2. 모델 크기나 위치 조절:
      - scale: 모델 크기 (기본값 1.0)
      - color: 모델 색상 (16진수)

   3. 모바일(안드로이드) 자이로센서 3D 회전 켜기/끄기:
      - enableAndroidGyro: true(켜기) / false(끄기)
   ========================================================================= */

const CONFIG = {
    modelPath: 'assets/model/rats3d.stl', // 교체할 STL 파일 경로 (파일명 대소문자 주의)
    color: 0x00d4ff,                     // 모델 색상 (형광 하늘색)
    scale: 0.15,                         // 모델 기본 크기 (폴백은 자동 조정됨)
    wireframe: true,                     // 와이어프레임 모드
    opacity: 0.4,                        // 투명도
    enableAndroidGyro: true              // 안드로이드 자이로센서 회전 기능 ON/OFF (true: 켜기, false: 끄기)
};

class Background3D {
    constructor() {
        this.container = document.getElementById('canvas-container');
        if (!this.container) return;

        // Scene 구성 요소
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.modelGroup = new THREE.Group(); // 모델을 담을 그룹
        this.model = null;

        // 인터랙션 상태 값
        this.pointerTarget = new THREE.Vector2(0, 0); // 마우스 목표 위치 (-1 ~ 1)
        this.pointer = new THREE.Vector2(0, 0);       // 현재 마우스 위치 (보간됨)
        this.scrollTarget = 0;                        // 스크롤 목표 값 (0 ~ 1)
        this.scroll = 0;                              // 현재 스크롤 값 (보간됨)

        this.clock = new THREE.Clock();
        this.lastMouseMoveTime = 0; // 마지막 마우스 움직임 시간
        this.isMouseMoving = false; // 마우스 움직임 활성화 여부

        // 모바일 OS 구분 및 안드로이드 자이로센서 상태
        this.mobileOS = this.detectMobileOS(); // 'ios' | 'android' | 'other'
        this.isGyroEnabled = Boolean(CONFIG.enableAndroidGyro) && this.mobileOS === 'android';
        this.isTouching = false; // 현재 화면 터치 중 여부
        this.hasGyroData = false; // 유효한 자이로센서 데이터 수신 여부
        this.gyroSource = 'none'; // 'none' | 'orientation' | 'motion'
        this.gyroBaseBeta = null; // 초기 기기 기울기(beta) 기준값
        this.gyroTarget = new THREE.Vector2(0, 0); // 자이로 목표 값 (-1 ~ 1)
        this.gyro = new THREE.Vector2(0, 0);       // 현재 자이로 값 (보간됨)
        this.gyroDebugEl = null;                   // ?gyroDebug=1 확인용 오버레이

        this.init();
        this.animate();
    }

    // 모바일 OS 판별 (iOS / Android 구분)
    detectMobileOS() {
        const ua = navigator.userAgent || navigator.vendor || window.opera || '';
        const platform = navigator.platform || '';
        const uaDataPlatform = (navigator.userAgentData && navigator.userAgentData.platform) || '';
        const maxTouchPoints = navigator.maxTouchPoints || 0;

        // iOS 감지 (iPhone, iPad, iPod 및 iPadOS 13+ 데스크톱 모드 포함)
        const isIOS = /iPad|iPhone|iPod/i.test(ua) ||
            /iOS/i.test(uaDataPlatform) ||
            (platform === 'MacIntel' && maxTouchPoints > 1);

        if (isIOS) return 'ios';

        // Android 감지 (UA 및 User-Agent Client Hints 포함)
        if (/Android/i.test(ua) || /Android/i.test(uaDataPlatform)) return 'android';

        return 'other';
    }

    // 선형 보간 함수 (부드러운 움직임)
    lerp(start, end, factor) {
        return start + (end - start) * factor;
    }

    init() {
        // ... (기존 코드 생략)
        // 1. Scene 설정
        this.scene = new THREE.Scene();
        // 안개 효과 (배경색과 자연스럽게 섞이도록)
        this.scene.fog = new THREE.FogExp2(0x0a0e1a, 0.02);

        // 2. Camera 설정
        // window.innerWidth 대신 container 크기 사용
        const width = this.container.clientWidth || window.innerWidth;
        const height = this.container.clientHeight || window.innerHeight;

        this.camera = new THREE.PerspectiveCamera(75, width / height, 0.1, 1000);
        // 초기 위치 (이후 animate에서 갱신됨)
        this.camera.position.z = 5;

        // 3. Renderer 설정
        this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "high-performance" });
        this.renderer.setSize(width, height);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.container.appendChild(this.renderer.domElement);

        // 4. 조명 설정
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
        this.scene.add(ambientLight);

        const pointLight = new THREE.PointLight(0x00d4ff, 1.5);
        pointLight.position.set(5, 5, 5);
        this.scene.add(pointLight);

        const dirLight = new THREE.DirectionalLight(0xffffff, 1);
        dirLight.position.set(-5, 5, 5);
        this.scene.add(dirLight);

        // 5. 그룹 추가 및 모델 로드
        this.scene.add(this.modelGroup);
        this.loadModel();

        // 6. 이벤트 리스너 및 관찰자
        window.addEventListener('resize', () => this.onWindowResize());
        window.addEventListener('scroll', () => this.onScroll(), { passive: true });
        window.addEventListener('mousemove', (e) => this.onMouseMove(e), { passive: true });

        // 컨테이너 크기 변화 정밀 감지 (사이드바 토글 등 대응)
        this.resizeObserver = new ResizeObserver(() => this.onWindowResize());
        this.resizeObserver.observe(this.container);

        // 터치 디바이스 대응 (터치 시작 시 마우스 모드 강제 종료 + 터치 상태 추적)
        window.addEventListener('touchstart', () => {
            this.isMouseMoving = false;
            this.isTouching = true;
        }, { passive: true });

        window.addEventListener('touchend', (e) => {
            if (!e.touches || e.touches.length === 0) {
                this.isTouching = false;
            }
        }, { passive: true });

        window.addEventListener('touchcancel', () => {
            this.isTouching = false;
        }, { passive: true });

        window.addEventListener('blur', () => {
            this.isTouching = false;
        }, { passive: true });

        // 안드로이드 전용 자이로센서 리스너 등록 (CONFIG.enableAndroidGyro가 true일 때만 동작)
        if (this.isGyroEnabled) {
            if ('ondeviceorientation' in window || typeof window.DeviceOrientationEvent !== 'undefined') {
                window.addEventListener('deviceorientation', (e) => this.onDeviceOrientation(e), { passive: true });
            }
            if ('ondeviceorientationabsolute' in window) {
                window.addEventListener('deviceorientationabsolute', (e) => this.onDeviceOrientation(e), { passive: true });
            }
            // 일부 안드로이드 기기/브라우저에서 deviceorientation이 비어있을 때 가속도계(devicemotion) 폴백
            if ('ondevicemotion' in window || typeof window.DeviceMotionEvent !== 'undefined') {
                window.addEventListener('devicemotion', (e) => this.onDeviceMotion(e), { passive: true });
            }
            window.addEventListener('orientationchange', () => {
                this.gyroBaseBeta = null;
            }, { passive: true });
        }

        // URL에 ?gyroDebug=1 이 있을 때만 센서 상태 디버그 오버레이 표시
        if (typeof URLSearchParams !== 'undefined' && new URLSearchParams(window.location.search).get('gyroDebug') === '1') {
            this.initGyroDebugOverlay();
        }

        // 7. 파일 업로드 리스너
        const fileInput = document.getElementById('modelFile');
        if (fileInput) {
            fileInput.addEventListener('change', (e) => this.handleFileUpload(e));
        }

        // 초기 스크롤 값 계산
        this.onScroll();
    }

    handleFileUpload(event) {
        const file = event.target.files?.[0];
        if (!file) return;

        const ext = file.name.split('.').pop().toLowerCase();
        if (ext !== 'stl') {
            alert('.stl 파일만 지원합니다.');
            return;
        }

        const url = URL.createObjectURL(file);
        this.loadSTLFromURL(url);
    }

    loadSTLFromURL(url) {
        const loader = new THREE.STLLoader();

        // 기존 모델 제거 (fallback 포함)
        if (this.model) {
            this.modelGroup.remove(this.model);
            if (this.model.geometry) this.model.geometry.dispose();
            if (this.model.material) this.model.material.dispose();
            this.model = null;
        }

        loader.load(
            url,
            (geometry) => {
                this.createMesh(geometry);
                console.log('New STL loaded');
            },
            undefined,
            (error) => {
                console.error('Failed to load STL:', error);
                alert('STL 로드 실패. 파일이 손상되었거나 지원하지 않는 형식일 수 있습니다.');
                // 실패 시 폴백 복구는 선택 사항 (여기선 그냥 둠)
            }
        );
    }

    loadModel() {
        // 초기 로드는 설정된 경로 사용
        this.loadSTLFromURL(CONFIG.modelPath);
    }

    createMesh(geometry) {
        // 기존 모델 제거 (이중 안전장치)
        if (this.model) {
            this.modelGroup.remove(this.model);
            if (this.model.geometry) this.model.geometry.dispose();
            if (this.model.material) this.model.material.dispose();
        }

        geometry.center(); // 중심점 정렬

        // 자동 스케일 조정 (화면에 적절히 들어오도록)
        geometry.computeBoundingBox();
        const bbox = geometry.boundingBox;
        const size = new THREE.Vector3();
        bbox.getSize(size);
        const maxDim = Math.max(size.x, size.y, size.z);
        const targetSize = 2.0; // 목표 크기 (월드 좌표계 기준)
        const scaleFactor = targetSize / maxDim;

        const material = new THREE.MeshPhongMaterial({
            color: CONFIG.color,
            specular: 0x111111,
            shininess: 200,
            wireframe: CONFIG.wireframe,
            transparent: true,
            opacity: CONFIG.opacity
        });

        this.model = new THREE.Mesh(geometry, material);
        this.model.scale.set(scaleFactor, scaleFactor, scaleFactor);

        // 약간의 초기 회전
        this.model.rotation.x = -Math.PI / 6;

        this.modelGroup.add(this.model);
    }

    createFallbackModel() {
        // 임시 도형: Icosahedron (Tech 느낌)
        const geometry = new THREE.IcosahedronGeometry(1.5, 1);

        // Wireframe Material
        const material = new THREE.MeshBasicMaterial({
            color: CONFIG.color,
            wireframe: true,
            transparent: true,
            opacity: CONFIG.opacity
        });

        this.model = new THREE.Mesh(geometry, material);
        this.modelGroup.add(this.model);
    }

    onWindowResize() {
        if (!this.camera || !this.renderer) return;

        // 컨테이너가 변경된 크기에 맞춰짐 (CSS) -> 그 크기를 읽어서 리사이징
        const width = this.container.clientWidth;
        const height = this.container.clientHeight;

        if (width === 0 || height === 0) return;

        this.camera.aspect = width / height;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(width, height);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

        // 레이아웃 변경 시 스크롤 가능 범위가 바뀌므로 재계산
        this.onScroll();
    }

    onScroll() {
        const doc = document.documentElement;
        // 전체 스크롤 가능한 높이
        const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
        // 현재 스크롤 위치 (0 ~ 1 정규화)
        const currentScroll = Math.max(0, Math.min(maxScroll, window.scrollY || 0));
        this.scrollTarget = currentScroll / maxScroll;
    }

    onMouseMove(event) {
        this.isMouseMoving = true;
        this.lastMouseMoveTime = Date.now();

        const rect = this.container.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;

        this.pointerTarget.x = (x / rect.width) * 2 - 1;
        this.pointerTarget.y = -(y / rect.height) * 2 + 1;
    }

    initGyroDebugOverlay() {
        const el = document.createElement('div');
        el.style.cssText = 'position:fixed;top:10px;left:10px;z-index:99999;background:rgba(0,0,0,0.75);color:#00d4ff;font:12px/1.4 monospace;padding:8px 10px;border-radius:8px;pointer-events:none;white-space:pre;';
        document.body.appendChild(el);
        this.gyroDebugEl = el;
    }

    getScreenOrientationAngle() {
        if (window.screen && window.screen.orientation && typeof window.screen.orientation.angle === 'number') {
            return window.screen.orientation.angle;
        }
        return typeof window.orientation === 'number' ? window.orientation : 0;
    }

    applyGyroTilt(rawGamma, rawBeta) {
        const angle = this.getScreenOrientationAngle();
        let tiltX = rawGamma;
        let tiltY = rawBeta;

        if (angle === 90) {
            tiltX = rawBeta;
            tiltY = -rawGamma;
        } else if (angle === -90 || angle === 270) {
            tiltX = -rawBeta;
            tiltY = rawGamma;
        } else if (angle === 180) {
            tiltX = -rawGamma;
            tiltY = -rawBeta;
        }

        // 처음 수신된 유효한 기기 기울기를 기준 자세로 설정 (손에 들고 보는 각도 보정)
        if (this.gyroBaseBeta === null) {
            this.gyroBaseBeta = tiltY;
        }

        const maxTiltDeg = 30;
        const normX = Math.max(-1, Math.min(1, tiltX / maxTiltDeg));
        const normY = Math.max(-1, Math.min(1, (tiltY - this.gyroBaseBeta) / maxTiltDeg));

        this.gyroTarget.x = normX;
        this.gyroTarget.y = normY;
        this.hasGyroData = true;
    }

    onDeviceOrientation(event) {
        if (!this.isGyroEnabled) return;
        if (event.beta === null || event.gamma === null || typeof event.beta !== 'number' || typeof event.gamma !== 'number') {
            return;
        }

        // 일부 안드로이드 브라우저에서 센서 초기화 직전 (0, 0, 0) 더미 이벤트가 먼저 오는 경우 무시
        if (!this.hasGyroData && event.alpha === 0 && event.beta === 0 && event.gamma === 0) {
            return;
        }

        this.gyroSource = 'orientation';
        this.applyGyroTilt(event.gamma, event.beta);
    }

    onDeviceMotion(event) {
        if (!this.isGyroEnabled || this.gyroSource === 'orientation') return;
        const acc = event.accelerationIncludingGravity;
        if (!acc || typeof acc.x !== 'number' || typeof acc.y !== 'number' || typeof acc.z !== 'number') {
            return;
        }
        if (acc.x === 0 && acc.y === 0 && acc.z === 0) return;

        // 중력 가속도 벡터로부터 좌우(gamma), 앞뒤(beta) 기울기(deg) 계산
        const radToDeg = 180 / Math.PI;
        const rawGamma = Math.atan2(-acc.x, Math.sqrt(acc.y * acc.y + acc.z * acc.z)) * radToDeg;
        const rawBeta = Math.atan2(acc.y, acc.z) * radToDeg;

        this.gyroSource = 'motion';
        this.applyGyroTilt(rawGamma, rawBeta);
    }

    animate() {
        requestAnimationFrame(() => this.animate());

        const dt = Math.min(0.05, this.clock.getDelta());
        const currentTime = Date.now();
        const smoothFactor = 1 - Math.pow(0.001, dt);
        const gyroSmoothFactor = 1 - Math.pow(0.0001, dt);

        this.scroll = this.lerp(this.scroll, this.scrollTarget, smoothFactor);

        // 2. 스마트 호버 디텍션 (Activity-based Detection)
        // 마우스 움직임이 2초 이상 없거나 터치 기기일 경우 Idle 애니메이션 활성화
        const inactivityDuration = currentTime - this.lastMouseMoveTime;
        const shouldShowIdle = !this.isMouseMoving || inactivityDuration > 2000;

        // 안드로이드에서 터치하지 않고 기존 터치/포인터 회전이 비활성 상태일 때만 자이로 사용
        const useGyro = this.isGyroEnabled && this.hasGyroData && !this.isTouching && shouldShowIdle;

        if (useGyro) {
            this.gyro.x = this.lerp(this.gyro.x, this.gyroTarget.x, gyroSmoothFactor);
            this.gyro.y = this.lerp(this.gyro.y, this.gyroTarget.y, gyroSmoothFactor);

            // 자이로 값을 시선 타겟에 직접 반영 (이중 보간 지연 방지)
            this.pointerTarget.x = this.gyro.x;
            this.pointerTarget.y = this.gyro.y;
        } else {
            this.gyro.x = this.lerp(this.gyro.x, 0, smoothFactor);
            this.gyro.y = this.lerp(this.gyro.y, 0, smoothFactor);

            if (shouldShowIdle) {
                const time = this.clock.getElapsedTime();
                // 부드러운 8자 형태 움직임 시뮬레이션
                const idleX = Math.sin(time * 0.5) * 0.15;
                const idleY = Math.cos(time * 0.7) * 0.1;

                // 현재 타겟을 Idle 위치로 서서히 보정
                this.pointerTarget.x = this.lerp(this.pointerTarget.x, idleX, smoothFactor);
                this.pointerTarget.y = this.lerp(this.pointerTarget.y, idleY, smoothFactor);
            }
        }

        const activeSmooth = useGyro ? gyroSmoothFactor : smoothFactor;
        this.pointer.x = this.lerp(this.pointer.x, this.pointerTarget.x, activeSmooth);
        this.pointer.y = this.lerp(this.pointer.y, this.pointerTarget.y, activeSmooth);

        // 2. 카메라 움직임 (스크롤 + 마우스 시선)
        // 스크롤을 내릴수록 카메라가 가까워짐 (Zoom In) 또는 뒤따라옴
        // Z: 5 (초기) -> 3.5 (끝)
        const camZ = this.lerp(6.0, 3.5, this.scroll);

        // 마우스 위치에 따라 카메라가 살짝 움직여서 입체감(Parallax) 부여
        const camX = this.pointer.x * 0.5;
        const camY = this.pointer.y * 0.5;

        // 카메라 위치 갱신
        this.camera.position.set(camX, camY + (this.scroll * 2), camZ); // Y축으로도 살짝 이동하여 따라가는 느낌

        // 카메라는 항상 원점(모델)을 바라봄
        this.camera.lookAt(0, this.scroll * 2, 0); // 모델과 함께 시선 이동

        // 3. 모델 자체 움직임
        if (this.modelGroup) {
            // 기본 자동 회전
            this.modelGroup.rotation.y += dt * 0.2;

            // 마우스/자이로에 따라 모델이 바라보는 방향 회전 (기울기)
            // X축 회전 (위아래): 마우스/자이로 Y 영향
            // Z축 회전 (좌우 기울기): 마우스/자이로 X 영향
            const targetRotX = this.pointer.y * 0.3 + this.gyro.y * 0.8;
            const targetRotZ = this.pointer.x * 0.2 - this.gyro.x * 0.45;

            this.modelGroup.rotation.x = this.lerp(this.modelGroup.rotation.x, targetRotX, activeSmooth);
            this.modelGroup.rotation.z = this.lerp(this.modelGroup.rotation.z, targetRotZ, activeSmooth);

            // 자이로 활성화 시 좌우 기울기에 따른 Y축 추가 회전 반응
            if (this.model) {
                const targetModelRotY = this.gyro.x * 1.2;
                this.model.rotation.y = this.lerp(this.model.rotation.y, targetModelRotY, activeSmooth);
            }

            if (this.gyroDebugEl) {
                this.gyroDebugEl.textContent =
                    `os=${this.mobileOS} enabled=${this.isGyroEnabled}\n` +
                    `src=${this.gyroSource} active=${useGyro} touch=${this.isTouching}\n` +
                    `gyro=(${this.gyro.x.toFixed(2)}, ${this.gyro.y.toFixed(2)}) secure=${window.isSecureContext}`;
            }

            // PC/태블릿(너비 768px 이상)일 때: 
            // 홈(메인) 페이지에서는 우측(2.0)에서 중앙(0)으로 부드럽게 이동,
            // 더보기(상세) 페이지에서는 스크롤 상관없이 처음부터 중앙(0) 유지
            let targetModelX = 0;
            if (window.innerWidth >= 768 && !window.isProjectDetailPage && !window.isSeminarDetailPage) {
                // 스크롤 0~20% 구간에서 2.0 -> 0으로 보간
                const scrollProgress = Math.min(1.0, this.scroll * 5.0);
                targetModelX = this.lerp(2.0, 0, scrollProgress);
            }

            // 스크롤에 따라 모델 위치 이동
            this.modelGroup.position.x = targetModelX;
            this.modelGroup.position.y = this.scroll * 1.5; // 위로 살짝 올라감
        }

        this.renderer.render(this.scene, this.camera);
    }
}

// 전역 초기화 함수로 변경 (index.html에서 제어 가능하도록)
window.initBackground3D = function () {
    if (window.background3DInstance) return window.background3DInstance;
    window.background3DInstance = new Background3D();
    return window.background3DInstance;
};

// 기존 자동 실행 코드 제거 또는 주석 처리 (index.html에서 명시적 호출 권장)
// document.addEventListener('DOMContentLoaded', () => { ... });

// 전역 이미지 우클릭(컨텍스트 메뉴) 방지
document.addEventListener('contextmenu', function (e) {
    if (e.target && e.target.tagName === 'IMG') {
        e.preventDefault();
    }
});
