// join-status.js
// 모집 기간 상태 자동 표시 (예정 / 진행 중 / 종료)
//
// 사용법 (join.html):
//   <li class="join-period" data-label="1학기 사전모집" data-start="2026-12-01" data-end="2027-01-01">
//       <span class="status">...</span> <span class="date-text">...</span>
//   </li>
// - data-start, data-end: YYYY-MM-DD (양 끝 날짜 포함)
// - 날짜 판단은 접속자 PC 시간대와 무관하게 한국 시간(KST) 기준

(function () {
    const STATUS = {
        upcoming: { text: '예정', className: 'upcoming' },
        open: { text: '진행 중', className: 'open' },
        closed: { text: '종료', className: 'closed' }
    };

    // 오늘 날짜를 한국 시간 기준 'YYYY-MM-DD' 문자열로 반환
    function getTodayKST() {
        try {
            // en-CA 로케일은 YYYY-MM-DD 형식으로 출력됨
            return new Intl.DateTimeFormat('en-CA', {
                timeZone: 'Asia/Seoul',
                year: 'numeric',
                month: '2-digit',
                day: '2-digit'
            }).format(new Date());
        } catch (e) {
            // Intl 시간대 미지원 브라우저 대비: UTC+9 직접 계산
            const kst = new Date(Date.now() + 9 * 60 * 60 * 1000);
            return kst.toISOString().slice(0, 10);
        }
    }

    function getStatus(today, start, end) {
        if (today < start) return STATUS.upcoming;
        if (today > end) return STATUS.closed;
        return STATUS.open;
    }

    function updateJoinPeriodStatus(root) {
        const scope = root || document;
        const today = getTodayKST();

        scope.querySelectorAll('.join-period[data-start][data-end]').forEach(item => {
            const start = item.dataset.start;
            const end = item.dataset.end;
            const label = item.dataset.label || '';
            const badge = item.querySelector('.status');
            if (!badge || !start || !end) return;

            const status = getStatus(today, start, end);
            badge.classList.remove('neutral', 'upcoming', 'open', 'closed');
            badge.classList.add(status.className);
            badge.textContent = label ? `${label}: ${status.text}` : status.text;
            item.dataset.status = status.className;
        });
    }

    window.updateJoinPeriodStatus = updateJoinPeriodStatus;
})();
