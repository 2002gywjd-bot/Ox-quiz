/* ══════════════════════════════════════════════════════════════════
   이야기 속으로 · 10단계 성교육 대화 게임
   교사 브라우저가 방장(호스트)이 되고, 학생은 PeerJS(WebRTC)로
   직접 연결됩니다. 서버·회원가입 없이 동작해요.
   ══════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  /* ─────────── 도우미 ─────────── */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.prototype.slice.call((root || document).querySelectorAll(sel));
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const clone = (o) => JSON.parse(JSON.stringify(o));

  const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const STORE_KEY = 'npcgame.scenario.v1';
  const SS_ROOM = 'npcgame.room.v1';
  const MAX_STUDENTS = 60;
  const LIMIT_EXTRA = 120;

  const PART_LABEL = { digital: '디지털', offline: '오프라인' };
  const SAFE_LABEL = { safe: '안전', warn: '주의', risk: '위험' };
  const EXPR_LABEL = { base: '기본', think: '고민', stern: '단호', smile: '안심' };

  /* ══════════════════════════════════════════════════════════════
     기본 시나리오 — 10단계
     ══════════════════════════════════════════════════════════════ */
  function defaultScenario() {
    return [
      {
        id: 1, part: 'digital',
        title: '낯선 사람의 사진 요구',
        goal: '요구를 거절하고 대화를 끝내는 방법을 안다',
        npcName: '하루', mood: 'think',
        lines: 'SNS에서 며칠 전부터 말을 걸어 온 사람이 있어요. 오늘은 "너 예쁘다·멋있다"는 말을 하더니, 갑자기 "사진 한 장만 보내 줘. 우리 사이인데."라고 했어요.',
        question: '이 요구에 어떻게 답할까요?',
        choices: [
          { text: '"우리 사이인데"라는 말에 사진을 보낸다', safe: 'risk', feedback: '한 번 보낸 사진은 되돌릴 수 없어요. 친해 보이는 말도 요구를 정당하게 만들지는 못해요.' },
          { text: '거절하고 대화를 끝낸 뒤, 차단하고 신고한다', safe: 'safe', feedback: '가장 안전한 선택이에요. 거절은 예의가 아니라 권리이고, 차단·신고로 요구가 이어지는 것을 막을 수 있어요.' },
          { text: '"우리 사이 아니잖아"라고 웃어넘기고 계속 대화한다', safe: 'warn', feedback: '거절했지만 대화를 이어 가면 요구는 다시 돌아와요. 경계를 알렸다면 대화를 끝내는 편이 안전해요.' },
          { text: '친구에게 물어보고, 친구가 보내도 된다고 해서 보낸다', safe: 'risk', feedback: '사진을 보내는 결정은 내 몫이고 책임도 나에게 남아요. 친구의 허락은 나를 지켜 주지 않아요.' }
        ],
        extraAllowed: true,
        reactionExpr: 'stern',
        reactionText: '사진은 보내는 순간 내 손을 떠나요. "우리 사이"라는 말로 경계를 넘으려는 사람일수록, 거절이 나를 지키는 일이에요.',
        key: '어떤 사진도 요구받아서 보낼 의무는 없어요. 요구 자체가 경계 침범의 신호예요.'
      },
      {
        id: 2, part: 'digital',
        title: '단톡방에 올라온 불법촬영물',
        goal: '보는 것·저장하는 것·보내는 것의 책임을 안다',
        npcName: '하루', mood: 'think',
        lines: '학급 단톡방에 누군가 불법 촬영물로 보이는 사진을 올리고 웃고 있어요. 친구 몇 명이 이모티콘으로 호응하고, "이거 봤어?"라는 메시지가 이어져요.',
        question: '이때 나는 어떻게 할까요?',
        choices: [
          { text: '재미있다며 이모티콘으로 호응한다', safe: 'risk', feedback: '호응은 다음 사진을 부추겨요. 피해자를 향한 조롱이 되고, 나도 가해의 일부가 돼요.' },
          { text: '사진을 저장해서 다른 친구에게 보낸다', safe: 'risk', feedback: '불법 촬영물은 저장·전송만으로도 처벌 대상이에요. "보여 주려고"라는 말은 이유가 되지 못해요.' },
          { text: '저장·전송하지 않고, 방장과 선생님께 알리고 신고를 돕는다', safe: 'safe', feedback: '가장 안전한 선택이에요. 피해자를 보호하는 동시에 나를 지키는 일이기도 해요.' },
          { text: '아무 말 없이 넘어간다', safe: 'warn', feedback: '가해를 키우지는 않지만 피해자는 여전히 혼자예요. 방장에게 알리는 것만으로도 도움이 돼요.' }
        ],
        extraAllowed: true,
        reactionExpr: 'stern',
        reactionText: '보는 것, 저장하는 것, 보내는 것 모두 피해를 키워요. 특히 저장과 전송은 나도 가해자가 될 수 있어요.',
        key: '불법 촬영물은 소지·저장·유포만으로도 처벌 대상이에요. 목격했다면 알리고 신고를 도와요.'
      },
      {
        id: 3, part: 'digital',
        title: '딥페이크 협박 메시지',
        goal: '협박에 돈으로 응하지 않고 증거를 남겨 신고한다',
        npcName: '하루', mood: 'stern',
        lines: '"네 얼굴로 만든 사진이 있어. 돈 안 보내면 친구들한테 다 뿌린다." 모르는 번호에서 사진 한 장과 함께 메시지가 왔어요. 손이 떨려요.',
        question: '어떻게 대응할까요?',
        choices: [
          { text: '무서워서 돈을 보낸다', safe: 'risk', feedback: '돈을 보내도 요구는 멈추지 않아요. 한 번 응하면 계속 요구하게 돼요.' },
          { text: '화면을 캡처해 증거를 남기고, 112와 디지털성범죄피해자지원센터에 신고한다', safe: 'safe', feedback: '가장 안전한 선택이에요. 캡처가 곧 증거이고, 신고가 요구를 멈추는 길이에요.' },
          { text: '부모님이 알까 봐 혼자 지우고 잊는다', safe: 'risk', feedback: '혼자 감당하면 협박은 계속돼요. 지우는 것은 증거를 지우는 일이에요.' },
          { text: '"합성도 처벌된다"고 알려 주며 계속 맞대응한다', safe: 'warn', feedback: '맞대응은 협박범과의 대화를 이어 가요. 증거를 남기고 신고한 뒤 차단하는 편이 안전해요.' }
        ],
        extraAllowed: true,
        reactionExpr: 'stern',
        reactionText: '돈을 보내도 멈추지 않아요. 캡처가 곧 증거예요. 그리고 혼자 감당하지 않아도 돼요.',
        key: '협박은 협박한 사람의 범죄예요. 지불이 아니라 증거 보존과 신고가 멈추는 길이에요.'
      },
      {
        id: 4, part: 'digital',
        title: '비밀을 요구하는 다정함',
        goal: '그루밍의 신호를 알아차리고 어른에게 말한다',
        npcName: '하루', mood: 'think',
        lines: '관심을 많이 주던 선배가 "너만 특별해"라며 선물을 주고, 점점 사적인 사진과 단둘의 만남을 요구해요. 그리고 "이건 우리 둘만의 비밀로 하자. 말하면 너만 손해야."라고 했어요.',
        question: '이 말을 어떻게 읽어야 할까요?',
        choices: [
          { text: '나를 아껴 주는 것이니 비밀을 지킨다', safe: 'risk', feedback: '다정함으로 경계를 무너뜨리는 것이 그루밍이에요. 비밀은 나를 고립시켜요.' },
          { text: '비밀을 요구하는 순간이 위험 신호임을 알고, 믿을 수 있는 어른에게 말한다', safe: 'safe', feedback: '가장 안전한 선택이에요. 말하는 순간 혼자가 아니게 돼요.' },
          { text: '먼저 만나서 이야기해 본다', safe: 'risk', feedback: '단둘의 만남은 위험을 키워요. 대화로 풀 문제가 아니라 알려야 할 문제예요.' },
          { text: '선배가 하라는 대로 부모님께 숨긴다', safe: 'risk', feedback: '숨기는 사이 요구는 커져요. 나를 보호해 줄 어른을 멀리 두지 마세요.' }
        ],
        extraAllowed: true,
        reactionExpr: 'stern',
        reactionText: '아껴 주는 사람은 비밀을 요구하지 않아요. "말하면 너만 손해"는 나를 혼자 만들려는 문장이에요.',
        key: '그루밍은 신뢰를 쌓아 경계를 무너뜨리는 과정이에요. 비밀 요구는 경고음이에요.'
      },
      {
        id: 5, part: 'digital',
        title: '이미 퍼진 사진, 그다음',
        goal: '증거를 남기고 도움을 요청하는 순서를 안다',
        npcName: '하루', mood: 'think',
        lines: '내 사진이 다른 사이트에 올라간 것을 알았어요. "나 때문에, 내가 조심했어야 했는데"라는 생각만 들어요. 아무에게도 말하지 못했어요.',
        question: '가장 먼저 할 일은 무엇일까요?',
        choices: [
          { text: '모든 걸 지우고 혼자 견딘다', safe: 'risk', feedback: '혼자 견디면 피해는 계속되고 삭제 지원도 받을 수 없어요.' },
          { text: '화면·대화·링크·시간을 캡처하고, 믿는 어른과 1366·디지털성범죄피해자지원센터에 도움을 요청한다', safe: 'safe', feedback: '가장 안전한 선택이에요. 캡처가 삭제 지원과 수사의 출발점이 돼요.' },
          { text: '가해자에게 사과를 요구하며 계속 대화한다', safe: 'risk', feedback: '가해자와의 대화는 2차 피해로 이어질 수 있어요. 증거를 남기고 차단하세요.' },
          { text: 'SNS에 직접 해명 글을 올린다', safe: 'risk', feedback: '해명은 확산을 부를 수 있어요. 먼저 도움을 받고, 공개 여부는 천천히 정해요.' }
        ],
        extraAllowed: true,
        reactionExpr: 'smile',
        reactionText: '네 잘못이 아니에요. 지금 필요한 건 사과가 아니라, 네 편에 서 주는 사람들이에요.',
        key: '증거 보존 → 믿을 수 있는 어른 → 1366·디지털성범죄피해자지원센터(삭제·수사·법률 지원)'
      },
      {
        id: 6, part: 'offline',
        title: '친한 선배의 손길',
        goal: '친한 사이라도 경계를 분명히 말한다',
        npcName: '하루', mood: 'think',
        lines: '친한 선배가 어깨와 허리를 자꾸 만져요. "우리 친한데 이 정도는 괜찮지?"라고 웃으며 말해요. 다른 친구들은 아무 말 없이 지나가요.',
        question: '이때 나는 어떻게 할까요?',
        choices: [
          { text: '관계가 어색해질까 봐 웃으며 넘긴다', safe: 'risk', feedback: '웃어넘기면 괜찮다는 신호로 받아들여져요. 불편함을 느낀 순간 이미 경계 침범이에요.' },
          { text: '"싫어요, 그만해 주세요"라고 분명히 말하고 자리를 피한다', safe: 'safe', feedback: '가장 안전한 선택이에요. 짧고 분명한 말이 가장 잘 전달돼요.' },
          { text: '선배 기분을 생각해 나중에 조심히 말한다', safe: 'warn', feedback: '미룰수록 같은 일이 반복돼요. 그 자리에서 말하는 편이 안전해요.' },
          { text: '다른 친구가 볼 때만 피하고 단둘일 때는 참는다', safe: 'risk', feedback: '단둘일 때 참는 것은 위험을 키워요. 사람이 없을 때 안전은 더 중요해요.' }
        ],
        extraAllowed: true,
        reactionExpr: 'stern',
        reactionText: '친한 사이라도 동의 없는 접촉은 접촉이에요. "괜찮지?"라고 묻는 사람이 아니라, 내가 괜찮은지가 기준이에요.',
        key: '경계는 내가 정해요. 거절은 관계를 끊는 말이 아니라 지키는 말이에요.'
      },
      {
        id: 7, part: 'offline',
        title: '"장난인데 왜 예민해?"',
        goal: '예민하다는 압박에 흔들리지 않고 거절한다',
        npcName: '하루', mood: 'think',
        lines: '친구가 성적인 농담과 신체 접촉을 반복해요. "장난인데 왜 예민하게 굴어?" 주변에서도 "그 정도로 삐지냐"고 해요. 나만 이상한 것 같아요.',
        question: '어떻게 말할까요?',
        choices: [
          { text: '예민하다는 말에 웃으며 넘긴다', safe: 'risk', feedback: '넘기면 "해도 되는 일"로 굳어져요. 내 불편함은 실제이고, 바뀌어야 할 건 그 행동이에요.' },
          { text: '"장난이어도 나는 싫어. 다시 하지 마"라고 말하고, 반복되면 어른께 알린다', safe: 'safe', feedback: '가장 안전한 선택이에요. 기준은 장난 여부가 아니라 내가 싫은지예요.' },
          { text: '나만 예민한가 싶어 참는다', safe: 'risk', feedback: '참는 사이 행동은 계속되고 나는 더 작아져요.' },
          { text: '친구들 앞에서 똑같이 장난으로 되갚는다', safe: 'risk', feedback: '되갚음은 또 다른 괴롭힘이 돼요. 멈추게 하는 말과 알림이 필요해요.' }
        ],
        extraAllowed: true,
        reactionExpr: 'stern',
        reactionText: '"예민하다"는 말은 내 감정을 문제 삼는 말이에요. 싫다는 말은 장난 여부와 상관없이 유효해요.',
        key: '동의는 "싫다고 하지 않아서"가 아니라 "좋다고 말했기 때문에" 성립해요.'
      },
      {
        id: 8, part: 'offline',
        title: '위험 신호를 알아차리기',
        goal: '자리를 벗어나 안전하게 귀가하는 규칙을 세운다',
        npcName: '하루', mood: 'think',
        lines: '잘 모르는 사람들과의 술자리. 취기가 올랐는데 "집까지 태워 줄게"라며 인적 드문 쪽으로 걸어가자고 해요. 휴대폰 배터리는 8%예요.',
        question: '위험 신호를 알아차렸다면 어떻게 할까요?',
        choices: [
          { text: '예의상 따라간다', safe: 'risk', feedback: '예의보다 안전이 먼저예요. "싫은 사람"이 아니라 "안전한 사람"과 이동해야 해요.' },
          { text: '자리를 먼저 떠나고, 가족·친구에게 위치와 상황을 알리며 안전하게 귀가한다', safe: 'safe', feedback: '가장 안전한 선택이에요. 미리 정해 둔 규칙이 순간의 판단을 대신해 줘요.' },
          { text: '조금 더 있다가 상황을 본다', safe: 'risk', feedback: '상황은 좋아지지 않아요. 애매할수록 먼저 빠져나오세요.' },
          { text: '술을 더 마시고 판단을 맡긴다', safe: 'risk', feedback: '판단력을 잃으면 스스로를 지키기 어려워져요. 잔은 손에 들고 있어도 판단은 맡기지 마세요.' }
        ],
        extraAllowed: true,
        reactionExpr: 'stern',
        reactionText: '위험은 갑자기 시작되지 않아요. "예의"보다 "안전"이 먼저예요.',
        key: '위치 공유 · 귀가 시간 · 잔 감시 · 자리 이탈, 미리 정한 규칙이 나를 지켜요.'
      },
      {
        id: 9, part: 'offline',
        title: '목격자로 서 있는 법',
        goal: '안전한 개입과 연대의 방법을 안다',
        npcName: '하루', mood: 'think',
        lines: '술자리에서 친구가 계속 불편한 표정인데, 옆에 앉은 사람이 팔을 붙잡고 따라가려 해요. 주변은 웃고만 있어요.',
        question: '어떻게 개입할까요?',
        choices: [
          { text: '모르는 척한다', safe: 'risk', feedback: '방관은 피해자를 혼자 남겨요. 작은 행동 하나가 상황을 바꿔요.' },
          { text: '"얘 나랑 먼저 갈 일 있어"처럼 자연스럽게 불러내고, 함께 귀가·신고로 이어 준다', safe: 'safe', feedback: '가장 안전한 선택이에요. 피해자를 난처하게 만들지 않고 자리를 벗어나게 해요.' },
          { text: '직접 싸우거나 몰아세운다', safe: 'risk', feedback: '다툼은 2차 피해와 위험을 키워요. 힘보다 방법이 필요해요.' },
          { text: 'SNS에 올려 알린다', safe: 'risk', feedback: '피해자의 사진과 상황이 퍼질 수 있어요. 동의 없는 공개는 또 다른 피해예요.' }
        ],
        extraAllowed: true,
        reactionExpr: 'smile',
        reactionText: '개입은 용감함보다 방법이에요. 함께 자리를 벗어나는 것이 첫걸음이에요.',
        key: '3D — Distract(주의 돌리기) · Delegate(다른 사람에게 맡기기) · Document(증거 남기기), 그리고 함께 귀가'
      },
      {
        id: 10, part: 'offline',
        title: '자책 대신 도움 요청',
        goal: '피해자 탓 없이 도움을 연결한다',
        npcName: '하루', mood: 'think',
        lines: '피해를 겪은 친구가 "내가 조심했어야 했는데"라고 말해요. 아무 말도 떠오르지 않아요.',
        question: '뭐라고 말해 줄까요?',
        choices: [
          { text: '"네가 왜 그랬어"라며 이유를 묻는다', safe: 'risk', feedback: '이유를 묻는 말은 피해자 탓으로 들려요. 가장 먼저 필요한 말은 "네 잘못이 아니야"예요.' },
          { text: '"네 잘못이 아니야. 네가 원하는 도움을 같이 찾자"라며 어른·기관과 연결한다', safe: 'safe', feedback: '가장 안전한 선택이에요. 공감 다음에 함께 찾는 것이 회복을 도와요.' },
          { text: '"잊어버려"라며 이야기를 끝낸다', safe: 'risk', feedback: '잊으라는 말은 이야기를 닫아 버려요. 말할 수 있는 자리를 남겨 주세요.' },
          { text: '"그 사람이 나쁜 사람이야"라고만 말한다', safe: 'warn', feedback: '가해를 짚는 말도 필요하지만, 지금 친구에게 먼저 필요한 건 "네 잘못이 아니야"예요.' }
        ],
        extraAllowed: true,
        reactionExpr: 'smile',
        reactionText: '가장 먼저 필요한 말은 "네 잘못이 아니야"예요. 그리고 혼자가 아니라는 것.',
        key: '피해 사실을 말하는 것 자체가 회복의 시작이에요. 112 · 1366 · 디지털성범죄피해자지원센터 · 해바라기센터'
      }
    ];
  }

  /* ══════════════════════════════════════════════════════════════
     NPC — 성중립 반신 캐릭터 (표정 4종)
     ══════════════════════════════════════════════════════════════ */
  let npcUid = 0;

  function npcFace(expr) {
    const eyeL = 108, eyeR = 152, eyeY = 120;
    if (expr === 'smile') {
      return `
        <path d="M95 100 Q108 94 121 100" fill="none" stroke="#3a3348" stroke-width="3.4" stroke-linecap="round"/>
        <path d="M139 100 Q152 94 165 100" fill="none" stroke="#3a3348" stroke-width="3.4" stroke-linecap="round"/>
        <path d="M100 122 Q108 112 116 122" fill="none" stroke="#2a2438" stroke-width="4" stroke-linecap="round"/>
        <path d="M144 122 Q152 112 160 122" fill="none" stroke="#2a2438" stroke-width="4" stroke-linecap="round"/>
        <ellipse cx="92" cy="139" rx="10" ry="6" fill="#f08a7c" opacity=".35"/>
        <ellipse cx="168" cy="139" rx="10" ry="6" fill="#f08a7c" opacity=".35"/>
        <path d="M117 145 Q130 161 143 145 Q130 153 117 145 Z" fill="#9d4b4b"/>
        <path d="M124 150 Q130 155 136 150" fill="none" stroke="#f5b8b3" stroke-width="2.4" stroke-linecap="round"/>`;
    }
    if (expr === 'stern') {
      return `
        <path d="M95 99 L121 108" fill="none" stroke="#3a3348" stroke-width="3.6" stroke-linecap="round"/>
        <path d="M165 99 L139 108" fill="none" stroke="#3a3348" stroke-width="3.6" stroke-linecap="round"/>
        <ellipse cx="${eyeL}" cy="${eyeY}" rx="6.4" ry="5" fill="#2a2438"/>
        <ellipse cx="${eyeR}" cy="${eyeY}" rx="6.4" ry="5" fill="#2a2438"/>
        <circle cx="110" cy="118" r="1.6" fill="#fff" opacity=".85"/>
        <circle cx="154" cy="118" r="1.6" fill="#fff" opacity=".85"/>
        <path d="M118 151 L142 151" stroke="#8d4a44" stroke-width="3.2" stroke-linecap="round"/>`;
    }
    if (expr === 'think') {
      return `
        <path d="M95 95 Q108 89 120 96" fill="none" stroke="#3a3348" stroke-width="3.4" stroke-linecap="round"/>
        <path d="M140 101 Q152 96 164 100" fill="none" stroke="#3a3348" stroke-width="3.4" stroke-linecap="round"/>
        <ellipse cx="${eyeL}" cy="${eyeY - 1}" rx="6" ry="7" fill="#2a2438"/>
        <ellipse cx="${eyeR}" cy="${eyeY - 1}" rx="6" ry="7" fill="#2a2438"/>
        <circle cx="110" cy="116" r="1.8" fill="#fff" opacity=".9"/>
        <circle cx="154" cy="116" r="1.8" fill="#fff" opacity=".9"/>
        <path d="M120 151 Q127 147 133 152 Q139 156 144 151" fill="none" stroke="#8d4a44" stroke-width="3" stroke-linecap="round"/>`;
    }
    return `
      <path d="M96 100 Q108 95 120 100" fill="none" stroke="#3a3348" stroke-width="3.4" stroke-linecap="round"/>
      <path d="M140 100 Q152 95 164 100" fill="none" stroke="#3a3348" stroke-width="3.4" stroke-linecap="round"/>
      <ellipse cx="${eyeL}" cy="${eyeY}" rx="6.2" ry="7.6" fill="#2a2438"/>
      <ellipse cx="${eyeR}" cy="${eyeY}" rx="6.2" ry="7.6" fill="#2a2438"/>
      <circle cx="110" cy="117" r="1.9" fill="#fff" opacity=".9"/>
      <circle cx="154" cy="117" r="1.9" fill="#fff" opacity=".9"/>
      <ellipse cx="93" cy="139" rx="9" ry="5" fill="#f08a7c" opacity=".18"/>
      <ellipse cx="167" cy="139" rx="9" ry="5" fill="#f08a7c" opacity=".18"/>
      <path d="M120 149 Q130 155 140 149" fill="none" stroke="#8d4a44" stroke-width="3.2" stroke-linecap="round"/>`;
  }

  function npcGlyph(expr) {
    if (expr === 'think') {
      return `<g opacity=".95">
        <circle cx="206" cy="64" r="18" fill="#fff" stroke="#dfe6fb"/>
        <text x="206" y="73" text-anchor="middle" font-size="23" font-weight="800" fill="#4a63c8" font-family="Pretendard, sans-serif">?</text>
      </g>`;
    }
    if (expr === 'stern') {
      return `<g opacity=".95">
        <circle cx="206" cy="64" r="18" fill="#fff" stroke="#f6d6d3"/>
        <text x="206" y="73" text-anchor="middle" font-size="23" font-weight="800" fill="#d9544c" font-family="Pretendard, sans-serif">!</text>
      </g>`;
    }
    if (expr === 'smile') {
      return `<g opacity=".9">
        <path d="M200 46 l3.4 8 8 3.4 -8 3.4 -3.4 8 -3.4 -8 -8 -3.4 8 -3.4z" fill="#f4c04a"/>
        <path d="M222 82 l2.4 5.6 5.6 2.4 -5.6 2.4 -2.4 5.6 -2.4 -5.6 -5.6 -2.4 5.6 -2.4z" fill="#8fd8bf"/>
      </g>`;
    }
    return '';
  }

  function npcSVG(expr) {
    const e = EXPR_LABEL[expr] ? expr : 'base';
    const uid = 'npc' + (++npcUid);
    return `<svg viewBox="0 0 260 330" role="img" aria-label="이야기 도우미 하루, ${EXPR_LABEL[e]} 표정" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="${uid}hood" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#5a74d8"/><stop offset="1" stop-color="#3b51a8"/>
    </linearGradient>
    <linearGradient id="${uid}hair" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#3b3448"/><stop offset="1" stop-color="#221d2c"/>
    </linearGradient>
    <radialGradient id="${uid}glow" cx="50%" cy="42%" r="58%">
      <stop offset="0" stop-color="#dbe4ff" stop-opacity=".9"/>
      <stop offset="1" stop-color="#dbe4ff" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <ellipse cx="130" cy="150" rx="124" ry="134" fill="url(#${uid}glow)"/>
  <ellipse cx="130" cy="317" rx="76" ry="11" fill="#2a3556" opacity=".10"/>
  <g>
    <path d="M84 250 C82 226 102 210 130 210 C158 210 178 226 176 250 C176 268 160 276 130 276 C100 276 84 268 84 250 Z" fill="#33479a"/>
    <path d="M116 162 h28 v34 c0 9 -28 9 -28 0 z" fill="#eab68f"/>
    <path d="M52 330 C50 288 64 254 98 242 L130 264 L162 242 C196 254 210 288 208 330 Z" fill="url(#${uid}hood)"/>
    <path d="M96 243 Q130 285 164 243" fill="none" stroke="#33479a" stroke-width="7" stroke-linecap="round"/>
    <path d="M120 258 L117 292" stroke="#f2f5ff" stroke-width="4" stroke-linecap="round"/>
    <path d="M141 258 L144 290" stroke="#f2f5ff" stroke-width="4" stroke-linecap="round"/>
    <circle cx="117" cy="294" r="3.4" fill="#f2f5ff"/>
    <circle cx="144" cy="292" r="3.4" fill="#f2f5ff"/>
    <path d="M99 302 Q130 295 161 302 L157 316 Q130 322 103 316 Z" fill="#4258bd"/>
    <ellipse cx="130" cy="112" rx="62" ry="70" fill="url(#${uid}hair)"/>
    <ellipse cx="73" cy="124" rx="8" ry="10.5" fill="#eab68f"/>
    <ellipse cx="187" cy="124" rx="8" ry="10.5" fill="#eab68f"/>
    <ellipse cx="130" cy="118" rx="55" ry="58" fill="#ffd9c0"/>
    <path d="M75 113 C75 68 99 46 130 46 C161 46 185 68 185 113 C178 102 170 96 164 90 C154 80 143 74 130 74 C117 74 106 80 96 90 C90 96 82 102 75 113 Z" fill="url(#${uid}hair)"/>
    <path d="M104 70 C112 62 124 58 136 60" fill="none" stroke="#5a5170" stroke-width="4" stroke-linecap="round" opacity=".55"/>
    <path d="M76 112 C72 132 73 150 79 162" fill="none" stroke="#2f2a3c" stroke-width="11" stroke-linecap="round" opacity=".95"/>
    <path d="M184 112 C188 132 187 150 181 162" fill="none" stroke="#2f2a3c" stroke-width="11" stroke-linecap="round" opacity=".95"/>
    <path d="M130 128 Q134 136 129 139" fill="none" stroke="#d99f7c" stroke-width="2.6" stroke-linecap="round"/>
    ${npcFace(e)}
    ${npcGlyph(e)}
  </g>
</svg>`;
  }

  /* ══════════════════════════════════════════════════════════════
     상태
     ══════════════════════════════════════════════════════════════ */
  const H = {
    role: null,
    code: '',
    peer: null,
    conns: new Map(),        // peerId → { conn, name }
    idx: 0,
    phase: 'ask',            // ask | reveal
    answers: {},             // stageIdx → Map(peerId → { name, choice, text })
    revealed: {},            // stageIdx → true
    scenario: [],
    live: false,
    tries: 0
  };

  const S = {
    code: '',
    name: '',
    peer: null,
    conn: null,
    joined: false,
    i: 0,
    phase: 'ask',
    stage: null,
    my: null,                // { choice } | { text }
    count: 0,
    timer: null
  };

  /* ══════════════════════════════════════════════════════════════
     화면 전환 · 공통
     ══════════════════════════════════════════════════════════════ */
  const SCREENS = ['landing', 'host', 'join', 'student'];

  function show(name) {
    SCREENS.forEach(function (k) {
      const el = $('#screen-' + k);
      if (el) el.hidden = (k !== name);
    });
    if (name !== 'host') hideOverlays();
  }

  function hideOverlays() {
    ['modal-qr', 'modal-edit'].forEach(function (id) {
      const el = $('#' + id);
      if (el) el.hidden = true;
    });
  }

  let toastTimer = null;
  function toast(msg, ms) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, ms || 2400);
  }

  function genCode(len) {
    let s = '';
    for (let i = 0; i < (len || 4); i++) {
      s += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
    return s;
  }

  function hostPeerId(code) { return 'npcg' + String(code).toLowerCase(); }

  function joinUrl() {
    return location.origin + location.pathname + '?room=' + H.code;
  }

  function sanitizeName(v) {
    let s = String(v == null ? '' : v)
      .replace(/[<>{}\\]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 10);
    return s;
  }

  function sanitizeText(v, max) {
    return String(v == null ? '' : v)
      .replace(/[<>]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, max || LIMIT_EXTRA);
  }

  function progressBars(n, total) {
    let out = '';
    for (let i = 0; i < total; i++) {
      out += '<i class="' + (i < n ? 'done' : i === n ? 'now' : '') + '"></i>';
    }
    return out;
  }

  /* ══════════════════════════════════════════════════════════════
     시나리오 저장 · 불러오기
     ══════════════════════════════════════════════════════════════ */
  function normalizeScenario(saved) {
    const base = defaultScenario();
    if (!saved || !Array.isArray(saved)) return base;
    return base.map(function (def, i) {
      const s = saved[i];
      if (!s || typeof s !== 'object') return def;
      const out = {
        id: def.id,
        part: s.part === 'offline' ? 'offline' : 'digital',
        title: sanitizeText(s.title, 40) || def.title,
        goal: sanitizeText(s.goal, 80) || def.goal,
        npcName: sanitizeText(s.npcName, 10) || def.npcName,
        mood: EXPR_LABEL[s.mood] ? s.mood : def.mood,
        lines: String(s.lines || def.lines).slice(0, 400) || def.lines,
        question: String(s.question || def.question).slice(0, 200) || def.question,
        choices: [],
        extraAllowed: s.extraAllowed !== false,
        reactionExpr: EXPR_LABEL[s.reactionExpr] ? s.reactionExpr : def.reactionExpr,
        reactionText: String(s.reactionText || def.reactionText).slice(0, 400) || def.reactionText,
        key: String(s.key || def.key).slice(0, 300) || def.key
      };
      const list = Array.isArray(s.choices) ? s.choices : def.choices;
      out.choices = list.slice(0, 4).map(function (c) {
        return {
          text: sanitizeText(c && c.text, 120) || '선택지',
          safe: (c && SAFE_LABEL[c.safe]) ? c.safe : 'warn',
          feedback: String((c && c.feedback) || '').slice(0, 300)
        };
      });
      if (out.choices.length < 2) out.choices = clone(def.choices);
      return out;
    });
  }

  function loadScenario() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return defaultScenario();
      return normalizeScenario(JSON.parse(raw));
    } catch (e) {
      return defaultScenario();
    }
  }

  function saveScenario() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(H.scenario));
      const el = $('#edit-state');
      if (el) el.textContent = '자동 저장됨';
    } catch (e) { /* 저장 공간이 없어도 수업은 진행된다 */ }
  }

  function curStage() { return H.scenario[H.idx]; }

  /* ══════════════════════════════════════════════════════════════
     교사 — 렌더
     ══════════════════════════════════════════════════════════════ */
  function answersFor(i) {
    if (!H.answers[i]) H.answers[i] = new Map();
    return H.answers[i];
  }

  function statsFor(i) {
    const s = H.scenario[i];
    const m = answersFor(i);
    const counts = s.choices.map(function () { return 0; });
    let extra = 0, total = 0, safe = 0;
    m.forEach(function (a) {
      total++;
      if (a.text) { extra++; return; }
      if (typeof a.choice === 'number' && counts[a.choice] != null) {
        counts[a.choice]++;
        if (s.choices[a.choice].safe === 'safe') safe++;
      }
    });
    return { counts: counts, extra: extra, total: total, safe: safe };
  }

  function renderAll() {
    renderTop();
    renderStage();
    renderTally();
    renderExtras();
    renderButtons();
  }

  function renderTop() {
    const s = curStage();
    if (!s) return;
    $('#h-stage-chip').textContent = (H.idx + 1) + ' / 10';
    const badge = $('#h-part');
    badge.textContent = PART_LABEL[s.part] || '디지털';
    badge.className = 'part-badge ' + (s.part === 'offline' ? 'part-offline' : 'part-digital');
    $('#h-dots').innerHTML = H.scenario.map(function (_, i) {
      const cls = i < H.idx ? 'done' : i === H.idx ? 'now' : '';
      return '<i class="' + cls + '"></i>';
    }).join('');
    $('#h-count').textContent = H.conns.size;
    $('#h-code').textContent = H.code || '----';
    $('#h-foot-count').textContent = (H.idx + 1) + '단계 · ' + (PART_LABEL[s.part] || '디지털');
  }

  function renderStage() {
    const s = curStage();
    if (!s) return;
    const revealed = H.phase === 'reveal';
    $('.stage-panel').classList.toggle('reveal', revealed);
    $('#h-no').textContent = H.idx + 1;
    $('#h-title').textContent = s.title;
    $('#h-goal').textContent = s.goal;
    const tag = $('#h-phase');
    tag.textContent = revealed ? '응답 공개' : '질문';
    tag.className = 'phase-tag' + (revealed ? ' reveal' : '');

    $('#h-who').textContent = s.npcName || '하루';
    $('#h-lines').textContent = s.lines;
    $('#h-question').textContent = s.question;

    const expr = revealed ? s.reactionExpr : s.mood;
    $('#h-npc').innerHTML = npcSVG(expr);

    const reaction = $('#h-reaction');
    if (revealed) {
      reaction.hidden = false;
      reaction.innerHTML = '<span class="reaction-tag">' + (s.npcName || '하루') + '의 반응</span><p></p>';
      reaction.querySelector('p').textContent = s.reactionText;
      $('#h-keyline').hidden = !s.key;
      $('#h-key').textContent = s.key;
      $('#h-hint').textContent = '해설을 읽고 이야기를 나눈 뒤 다음 단계로 넘어가세요.';
    } else {
      reaction.hidden = true;
      $('#h-keyline').hidden = true;
      $('#h-hint').textContent = '학생들이 답을 고르면 오른쪽에 실시간으로 쌓여요.';
    }

    const zone = $('#h-choice-zone');
    if (revealed) {
      zone.innerHTML = '<div class="feedback-list">' + s.choices.map(function (c, i) {
        return '<div class="fb-row ' + c.safe + '">' +
          '<span class="n">' + (i + 1) + '</span>' +
          '<div class="fb-body"><div class="fb-choice">' + escapeHtml(c.text) + '</div>' +
          '<div class="fb-text">' + escapeHtml(c.feedback || '') + '</div></div>' +
          '<span class="fb-tag">' + SAFE_LABEL[c.safe] + '</span></div>';
      }).join('') + '</div>';
    } else {
      zone.innerHTML = '<div class="choice-grid">' + s.choices.map(function (c, i) {
        return '<div class="choice-pill"><b>' + (i + 1) + '</b><span>' + escapeHtml(c.text) + '</span></div>';
      }).join('') + '</div>';
    }
  }

  function renderTally() {
    const s = curStage();
    const box = $('#h-bars');
    if (!s || !box) return;
    const st = statsFor(H.idx);
    const revealed = H.phase === 'reveal';
    $('#h-total').textContent = st.total;
    const denom = Math.max(st.total, 1);

    if (!st.total) {
      box.dataset.sig = '';
      box.innerHTML = '<li class="empty">아직 응답이 없어요. 학생 화면에서 선택지나 기타 답을 보내면 바로 집계돼요.</li>';
      return;
    }

    const sig = H.idx + '|' + H.phase + '|' + s.choices.map(function (c) { return c.text; }).join('§');
    const rows = st.counts.length + (st.extra ? 1 : 0);

    if (box.dataset.sig === sig && box.children.length === rows) {
      st.counts.forEach(function (n, i) {
        const row = box.children[i];
        if (!row) return;
        const pct = Math.round((n / denom) * 100);
        const fill = row.querySelector('.bar-fill');
        const num = row.querySelector('.bar-num');
        if (fill) fill.style.width = pct + '%';
        if (num) num.textContent = n + '명 · ' + pct + '%';
      });
      if (st.extra) {
        const row = box.children[st.counts.length];
        if (row) {
          const pct = Math.round((st.extra / denom) * 100);
          const fill = row.querySelector('.bar-fill');
          const num = row.querySelector('.bar-num');
          if (fill) fill.style.width = pct + '%';
          if (num) num.textContent = st.extra + '명 · ' + pct + '%';
        }
      }
      return;
    }

    let html = st.counts.map(function (n, i) {
      const c = s.choices[i];
      if (!c) return '';
      const pct = Math.round((n / denom) * 100);
      return '<li class="bar-row ' + (revealed ? c.safe : '') + '" data-i="' + i + '">' +
        '<span class="bar-label"><b>' + (i + 1) + '</b><span>' + escapeHtml(c.text) + '</span></span>' +
        '<span class="bar-num">' + n + '명 · ' + pct + '%</span>' +
        '<span class="bar-track"><span class="bar-fill" style="width:' + pct + '%"></span></span></li>';
    }).join('');
    if (st.extra) {
      const pct = Math.round((st.extra / denom) * 100);
      html += '<li class="bar-row" data-i="x"><span class="bar-label"><b>+</b><span>기타 직접 입력</span></span>' +
        '<span class="bar-num">' + st.extra + '명 · ' + pct + '%</span>' +
        '<span class="bar-track"><span class="bar-fill" style="width:' + pct + '%"></span></span></li>';
    }
    box.dataset.sig = sig;
    box.innerHTML = html;
  }

  function renderExtras() {
    const box = $('#h-extras');
    if (!box) return;
    const m = answersFor(H.idx);
    const rows = [];
    m.forEach(function (a) {
      if (a.text) rows.push(a);
    });
    $('#h-extra-n').textContent = rows.length;
    if (!rows.length) {
      box.innerHTML = '<p class="empty">학생들이 직접 쓴 생각이 여기에 올라와요.</p>';
      return;
    }
    box.innerHTML = '';
    rows.slice().reverse().slice(0, 40).forEach(function (a) {
      const d = document.createElement('div');
      d.className = 'extra-bubble';
      const who = document.createElement('span');
      who.className = 'who';
      who.textContent = a.name || '학생';
      const what = document.createElement('p');
      what.className = 'what';
      what.textContent = a.text;
      d.appendChild(who);
      d.appendChild(what);
      box.appendChild(d);
    });
  }

  function renderButtons() {
    const revealed = H.phase === 'reveal';
    $('#btn-reveal').hidden = revealed;
    $('#btn-next').hidden = !revealed;
    $('#btn-next').textContent = H.idx >= H.scenario.length - 1 ? '전체 요약 보기' : '다음 단계 →';
    $('#btn-prev').disabled = H.idx === 0;
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ══════════════════════════════════════════════════════════════
     교사 — QR · 방
     ══════════════════════════════════════════════════════════════ */
  function makeQR(el, url, size) {
    if (!el) return;
    el.innerHTML = '';
    if (window.QRCode && window.QRCode.CorrectLevel) {
      try {
        new window.QRCode(el, {
          text: url,
          width: size || 208,
          height: size || 208,
          colorDark: '#17223a',
          colorLight: '#ffffff',
          correctLevel: window.QRCode.CorrectLevel.M
        });
        return;
      } catch (e) { /* 아래 대체 링크 */ }
    }
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener';
    a.textContent = 'QR을 만들지 못했어요. 참여 링크 열기';
    a.style.fontSize = '10px';
    a.style.color = '#4a63c8';
    el.appendChild(a);
  }

  function renderJoinPanel() {
    const url = joinUrl();
    const pretty = url.replace(/^https?:\/\//, '');
    $('#h-code').textContent = H.code || '----';
    $('#h-url').textContent = pretty;
    $('#big-code').textContent = H.code || '----';
    $('#big-url').textContent = pretty;
    makeQR($('#h-qr'), url, 200);
    makeQR($('#big-qr'), url, 208);
  }

  function setLive(state, msg) {
    const el = $('#h-live');
    if (!el) return;
    el.className = 'live' + (state === 'on' ? ' on' : state === 'bad' ? ' bad' : '');
    el.title = msg || '';
  }

  function startHost() {
    H.scenario = loadScenario();
    const fromUrl = (new URLSearchParams(location.search).get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    let saved = '';
    try { saved = sessionStorage.getItem(SS_ROOM) || ''; } catch (e) { saved = ''; }
    H.code = fromUrl || saved || genCode(4);
    H.idx = 0;
    H.phase = 'ask';
    H.answers = {};
    H.revealed = {};
    H.role = 'host';
    if (location.search.indexOf('room=') < 0) {
      try { history.replaceState(null, '', location.pathname); } catch (e) {}
    }
    show('host');
    renderAll();
    renderJoinPanel();
    setLive('wait', '실시간 연결을 준비하는 중');
    connectHost();
  }

  function connectHost() {
    if (!window.Peer) {
      setLive('bad', '실시간 연결 프로그램을 불러오지 못했어요. 학생 없이 발표용으로 진행할 수 있어요.');
      toast('실시간 연결을 준비하지 못했어요. 화면은 그대로 진행할 수 있어요.', 4200);
      return;
    }
    let peer;
    try {
      peer = new window.Peer(hostPeerId(H.code), { debug: 1 });
    } catch (e) {
      setLive('bad', '연결을 시작하지 못했어요.');
      return;
    }
    H.peer = peer;

    peer.on('open', function () {
      H.live = true;
      try { sessionStorage.setItem(SS_ROOM, H.code); } catch (e) {}
      setLive('on', '실시간 연결됨 · 학생 ' + H.conns.size + '명');
    });

    peer.on('error', function (err) {
      const type = err && err.type;
      if (type === 'unavailable-id' && H.tries < 3) {
        H.tries++;
        try { peer.destroy(); } catch (e) {}
        H.code = genCode(4);
        try { sessionStorage.setItem(SS_ROOM, H.code); } catch (e) {}
        setLive('bad', '방 코드를 새로 만들었어요.');
        renderTop();
        renderJoinPanel();
        setTimeout(connectHost, 150);
        return;
      }
      if (type === 'peer-unavailable') return;
      setLive('bad', '연결이 불안정해요. 새로고침하면 다시 연결돼요.');
      console.warn('[peer]', type, err && err.message);
    });

    peer.on('disconnected', function () {
      setLive('bad', '연결이 끊겨 다시 연결하는 중');
      try { peer.reconnect(); } catch (e) {}
    });

    peer.on('connection', function (conn) {
      conn.on('data', function (d) { handleHostData(conn, d); });
      conn.on('close', function () { dropConn(conn.peer); });
      conn.on('error', function () { dropConn(conn.peer); });
    });
  }

  function dropConn(peerId) {
    if (!H.conns.has(peerId)) return;
    const rec = H.conns.get(peerId);
    H.conns.delete(peerId);
    renderTop();
    updateLiveCount();
    broadcast({ t: 'tally', total: H.conns.size });
    if (rec && rec.name) toast(rec.name + ' 님이 나갔어요.', 1600);
  }

  function updateLiveCount() {
    const el = $('#h-live');
    if (el && H.live) el.title = '실시간 연결됨 · 학생 ' + H.conns.size + '명';
  }

  function handleHostData(conn, d) {
    if (!d || typeof d !== 'object') return;

    if (d.t === 'join') {
      if (H.conns.size >= MAX_STUDENTS) {
        try { conn.send({ t: 'err', msg: '참여 인원이 가득 찼어요.' }); } catch (e) {}
        return;
      }
      const name = sanitizeName(d.name) || '학생';
      H.conns.set(conn.peer, { conn: conn, name: name });
      try {
        conn.send({ t: 'hello', name: name });
        conn.send({ t: 'stage', i: H.idx, total: H.stageCount, phase: H.phase, stage: publicStage() });
        conn.send({ t: 'tally', total: H.conns.size });
      } catch (e) {}
      renderTop();
      updateLiveCount();
      toast(name + ' 님이 들어왔어요.', 1500);
      return;
    }

    if (d.t === 'ans') {
      if (!H.conns.has(conn.peer)) return;
      const m = answersFor(H.idx);
      if (m.has(conn.peer)) return;
      const stage = curStage();
      let entry = { name: (H.conns.get(conn.peer) || {}).name || '학생', choice: null, text: null };
      if (d.text) {
        if (!stage.extraAllowed) return;
        entry.text = sanitizeText(d.text, LIMIT_EXTRA);
        if (!entry.text) return;
      } else {
        const i = parseInt(d.choice, 10);
        if (!(i >= 0 && i < stage.choices.length)) return;
        entry.choice = i;
      }
      m.set(conn.peer, entry);
      renderTally();
      renderExtras();
      broadcastTally();
      return;
    }

    if (d.t === 'ping') {
      try { conn.send({ t: 'pong' }); } catch (e) {}
    }
  }

  function broadcast(msg) {
    H.conns.forEach(function (rec) {
      try { rec.conn.send(msg); } catch (e) { /* 개별 전송 실패는 무시 */ }
    });
  }

  function broadcastTally() {
    const st = statsFor(H.idx);
    broadcast({ t: 'tally', total: H.conns.size, answered: st.total });
  }

  function publicStage() {
    const s = curStage();
    return {
      part: s.part,
      title: s.title,
      goal: s.goal,
      npcName: s.npcName,
      lines: s.lines,
      question: s.question,
      choices: s.choices.map(function (c) { return c.text; }),
      extraAllowed: s.extraAllowed !== false,
      reactionExpr: s.reactionExpr,
      reactionText: s.reactionText,
      key: s.key,
      feedback: H.phase === 'reveal'
        ? s.choices.map(function (c) { return { safe: c.safe, feedback: c.feedback }; })
        : null
    };
  }

  function sendStage() {
    broadcast({ t: 'stage', i: H.idx, total: H.scenario.length, phase: H.phase, stage: publicStage() });
  }

  function goStage(i) {
    H.idx = clamp(i, 0, H.scenario.length - 1);
    H.phase = H.revealed[H.idx] ? 'reveal' : 'ask';
    renderAll();
    sendStage();
    broadcastTally();
  }

  function doReveal() {
    H.phase = 'reveal';
    H.revealed[H.idx] = true;
    renderTop();
    renderStage();
    renderTally();
    renderButtons();
    sendStage();
  }

  function doNext() {
    if (H.idx >= H.scenario.length - 1) { openSummary(); return; }
    H.phase = 'ask';
    H.idx++;
    renderAll();
    sendStage();
    broadcastTally();
  }

  /* ══════════════════════════════════════════════════════════════
     전체 요약
     ══════════════════════════════════════════════════════════════ */
  function openSummary() {
    const list = $('#summary-list');
    list.innerHTML = '';
    let allTotal = 0, allSafe = 0;

    H.scenario.forEach(function (s, i) {
      const st = statsFor(i);
      allTotal += st.total;
      allSafe += st.safe;
      let best = -1, bestN = 0;
      st.counts.forEach(function (n, k) { if (n > bestN) { bestN = n; best = k; } });

      const row = document.createElement('div');
      row.className = 'sum-row' + (s.part === 'offline' ? ' offline' : '');
      const n = document.createElement('span');
      n.className = 'n';
      n.textContent = i + 1;
      const body = document.createElement('div');
      body.className = 'body';
      const top = document.createElement('div');
      top.className = 'sum-top';
      const h = document.createElement('h4');
      h.textContent = s.title;
      const stat = document.createElement('span');
      stat.className = 'stat';
      if (!st.total) {
        stat.textContent = '응답 없음';
      } else if (best < 0) {
        stat.textContent = st.total + '명 · 대부분 기타';
      } else {
        stat.textContent = st.total + '명 · ' + (best + 1) + '번 ' + Math.round((bestN / st.total) * 100) + '%';
      }
      const p = document.createElement('p');
      p.textContent = s.key;
      top.appendChild(h); top.appendChild(stat);
      body.appendChild(top); body.appendChild(p);
      row.appendChild(n); row.appendChild(body);
      list.appendChild(row);
    });

    $('#overlay-summary').hidden = false;
    broadcast({ t: 'end' });
  }

  /* ══════════════════════════════════════════════════════════════
     시나리오 편집
     ══════════════════════════════════════════════════════════════ */
  let editIdx = 0;

  function openEditor() {
    editIdx = H.idx;
    $('#modal-edit').hidden = false;
    renderEditTabs();
    fillEditor();
  }

  function renderEditTabs() {
    const box = $('#edit-tabs');
    box.innerHTML = H.scenario.map(function (s, i) {
      return '<button type="button" data-i="' + i + '" class="' + (s.part === 'offline' ? 'offline' : 'digital') + (i === editIdx ? ' on' : '') + '">' + (i + 1) + '</button>';
    }).join('');
  }

  function fillEditor() {
    const s = H.scenario[editIdx];
    $('#e-title').value = s.title;
    $('#e-part').value = s.part;
    $('#e-goal').value = s.goal;
    $('#e-npcname').value = s.npcName;
    $('#e-mood').value = s.mood;
    $('#e-lines').value = s.lines;
    $('#e-question').value = s.question;
    $('#e-extra').checked = s.extraAllowed !== false;
    $('#e-expr').value = s.reactionExpr;
    $('#e-reaction').value = s.reactionText;
    $('#e-key').value = s.key;
    renderEditChoices();
  }

  function renderEditChoices() {
    const s = H.scenario[editIdx];
    const box = $('#e-choices');
    box.innerHTML = '';
    s.choices.forEach(function (c, i) {
      const row = document.createElement('div');
      row.className = 'edit-choice';
      row.innerHTML =
        '<b>' + (i + 1) + '</b>' +
        '<input type="text" data-k="text" value="' + escapeHtml(c.text) + '" maxlength="120" placeholder="선택지 내용">' +
        '<select data-k="safe">' +
          '<option value="safe"' + (c.safe === 'safe' ? ' selected' : '') + '>안전</option>' +
          '<option value="warn"' + (c.safe === 'warn' ? ' selected' : '') + '>주의</option>' +
          '<option value="risk"' + (c.safe === 'risk' ? ' selected' : '') + '>위험</option>' +
        '</select>' +
        '<textarea data-k="feedback" rows="2" maxlength="300" placeholder="이 선택에 대한 피드백">' + escapeHtml(c.feedback) + '</textarea>' +
        '<button type="button" class="del" data-del="' + i + '" aria-label="선택지 삭제">✕</button>';
      box.appendChild(row);
    });
  }

  function syncEditorField(key, value) {
    const s = H.scenario[editIdx];
    if (key === 'extraAllowed') s.extraAllowed = !!value;
    else if (EXPR_LABEL[value] && (key === 'mood' || key === 'reactionExpr')) s[key] = value;
    else if (key === 'part') s.part = value === 'offline' ? 'offline' : 'digital';
    else s[key] = value;
    saveScenario();
    if (editIdx === H.idx) { renderTop(); renderStage(); renderTally(); renderButtons(); }
    renderEditTabs();
  }

  function syncChoice(idx, key, value) {
    const s = H.scenario[editIdx];
    if (!s.choices[idx]) return;
    s.choices[idx][key] = value;
    saveScenario();
    if (editIdx === H.idx) { renderStage(); renderTally(); }
  }

  function addChoice() {
    const s = H.scenario[editIdx];
    if (s.choices.length >= 4) { toast('선택지는 4개까지 넣을 수 있어요.'); return; }
    s.choices.push({ text: '새 선택지', safe: 'warn', feedback: '' });
    saveScenario();
    renderEditChoices();
    if (editIdx === H.idx) { renderStage(); renderTally(); }
  }

  function delChoice(i) {
    const s = H.scenario[editIdx];
    if (s.choices.length <= 2) { toast('선택지는 2개 이상 필요해요.'); return; }
    s.choices.splice(i, 1);
    saveScenario();
    renderEditChoices();
    if (editIdx === H.idx) { renderStage(); renderTally(); }
  }

  /* ══════════════════════════════════════════════════════════════
     학생 — 입장
     ══════════════════════════════════════════════════════════════ */
  function startStudent(code, name) {
    S.code = code;
    S.name = name;
    S.joined = false;
    S.my = null;
    S.stage = null;
    S.phase = 'ask';
    setJoinStatus('방을 찾는 중…', 'busy');
    setJoinBusy(true);

    if (!window.Peer) {
      setJoinStatus('연결 프로그램을 불러오지 못했어요. 새로고침해 주세요.', true);
      setJoinBusy(false);
      return;
    }

    let peer;
    try { peer = new window.Peer({ debug: 1 }); }
    catch (e) { setJoinStatus('연결을 시작하지 못했어요.', true); setJoinBusy(false); return; }
    S.peer = peer;

    function fail(msg) {
      if (S.joined) return;
      clearTimeout(S.timer);
      setJoinBusy(false);
      setJoinStatus(msg, true);
      try { peer.destroy(); } catch (e) {}
      if (S.peer === peer) S.peer = null;
      S.conn = null;
    }

    S.timer = setTimeout(function () {
      fail('응답이 없어요. 방 코드를 확인하고 다시 시도해 주세요.');
    }, 15000);

    peer.on('open', function () {
      const conn = peer.connect(hostPeerId(S.code), { reliable: true });
      S.conn = conn;

      conn.on('open', function () {
        try { conn.send({ t: 'join', name: S.name }); } catch (e) {}
      });
      conn.on('data', function (d) { handleStudentData(d, fail); });
      conn.on('close', function () {
        if (!S.joined) { fail('방에 연결하지 못했어요.'); return; }
        toast('선생님과 연결이 끊겼어요. 새로고침해 주세요.', 4000);
      });
      conn.on('error', function () {
        if (!S.joined) fail('방에 연결하지 못했어요. 코드를 확인해 주세요.');
      });
    });

    peer.on('error', function (err) {
      const type = err && err.type;
      if (type === 'peer-unavailable') { fail('방을 찾을 수 없어요. 코드를 다시 확인해 주세요.'); return; }
      if (type === 'network' || type === 'server-error' || type === 'socket-error') {
        fail('연결 서버에 문제가 있어요. 잠시 후 다시 시도해 주세요.');
      }
    });
  }

  function setJoinStatus(msg, state) {
    const el = $('#join-status');
    if (!el) return;
    el.textContent = msg || '';
    el.className = 'join-status' + (state === 'err' ? ' err' : state === 'busy' ? ' busy' : '');
  }

  function setJoinBusy(busy) {
    const b = $('#btn-join-go');
    if (!b) return;
    b.disabled = !!busy;
    b.textContent = busy ? '연결 중…' : '입장하기';
  }

  function handleStudentData(d, fail) {
    if (!d || typeof d !== 'object') return;

    if (d.t === 'hello') {
      S.joined = true;
      clearTimeout(S.timer);
      setJoinBusy(false);
      setJoinStatus('');
      $('#s-me').textContent = S.name;
      show('student');
      renderStudent();
      return;
    }
    if (d.t === 'stage') {
      if (d.i !== S.i) S.my = null;
      S.i = d.i;
      S.phase = d.phase;
      S.stage = d.stage;
      S.total = d.total || 10;
      renderStudent();
      return;
    }
    if (d.t === 'tally') {
      S.count = d.total || 0;
      const el = $('#s-count');
      if (el) el.textContent = S.count;
      return;
    }
    if (d.t === 'end') {
      S.ended = true;
      renderStudent();
      return;
    }
    if (d.t === 'err') {
      if (!S.joined && fail) fail(d.msg || '입장할 수 없어요.');
      else toast(d.msg || '입장할 수 없어요.', 3000);
      return;
    }
    if (d.t === 'bye') {
      toast('선생님이 방을 닫았어요.', 3000);
      setTimeout(function () { location.href = location.pathname; }, 1400);
    }
  }

  /* ══════════════════════════════════════════════════════════════
     학생 — 렌더
     ══════════════════════════════════════════════════════════════ */
  function renderStudent() {
    if (!S.stage) return;
    const s = S.stage;
    const total = S.total || 10;
    const revealed = S.phase === 'reveal' || S.ended;

    $('#s-stage').textContent = (S.i + 1) + ' / ' + total;
    $('#s-progress').innerHTML = progressBars(S.i, total);
    const badge = $('#s-part');
    badge.textContent = PART_LABEL[s.part] || '디지털';
    badge.className = 'part-badge ' + (s.part === 'offline' ? 'part-offline' : 'part-digital');

    $('#s-who').textContent = s.npcName || '하루';
    $('#s-text').textContent = s.lines;
    $('#s-q').textContent = s.question;
    $('#s-npc').innerHTML = npcSVG(revealed ? (s.reactionExpr || 'smile') : 'think');

    const choicesBox = $('#s-choices');
    const extraForm = $('#s-extra-form');
    const doneBox = $('#s-done');
    const revealBox = $('#s-reveal');
    const waitBox = $('#s-wait');

    if (S.ended) {
      choicesBox.hidden = true;
      extraForm.hidden = true;
      doneBox.hidden = true;
      waitBox.hidden = true;
      revealBox.hidden = false;
      revealBox.innerHTML =
        '<div class="s-reveal-key"><b>수업을 마치며</b>오늘 이야기한 것은 모두 여러분의 잘못이 아니에요. 혼자 견디지 않아도 돼요.<br>112 · 1366 · 디지털성범죄피해자지원센터 02-735-8994</div>';
      return;
    }

    if (!revealed) {
      if (S.my) {
        choicesBox.hidden = true;
        extraForm.hidden = true;
        revealBox.hidden = true;
        doneBox.hidden = false;
        waitBox.hidden = false;
        $('#s-done-label').textContent = S.my.text ? '내가 쓴 답' : '내가 고른 답';
        $('#s-done-text').textContent = S.my.text ? S.my.text
          : (S.my.choice + 1) + '번 · ' + (s.choices[S.my.choice] || '');
        const waitText = waitBox.querySelector('p');
        if (waitText) waitText.textContent = '선생님이 다음 이야기를 준비하고 있어요.';
      } else {
        choicesBox.hidden = false;
        doneBox.hidden = true;
        revealBox.hidden = true;
        waitBox.hidden = true;
        choicesBox.innerHTML = '';
        s.choices.forEach(function (text, i) {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 's-choice';
          b.dataset.choice = String(i);
          const num = document.createElement('b');
          num.textContent = String(i + 1);
          const span = document.createElement('span');
          span.textContent = text;
          b.appendChild(num);
          b.appendChild(span);
          choicesBox.appendChild(b);
        });
        extraForm.hidden = s.extraAllowed === false;
        if (s.extraAllowed !== false) {
          $('#s-extra-input').value = '';
          $('#s-extra-count').textContent = '0 / ' + LIMIT_EXTRA;
        }
      }
      return;
    }

    /* 응답 공개 */
    choicesBox.hidden = true;
    extraForm.hidden = true;
    doneBox.hidden = true;
    waitBox.hidden = S.my ? false : true;
    revealBox.hidden = false;

    let html = '';
    if (S.my) {
      if (S.my.text) {
        html += '<div class="s-reveal-card mine warn">' +
          '<div class="s-reveal-head"><span class="s-reveal-label">내가 쓴 답</span><span class="s-reveal-tag">함께 이야기해 볼 답</span></div>' +
          '<p class="s-reveal-choice">' + escapeHtml(S.my.text) + '</p>' +
          '<p class="s-reveal-text">직접 쓴 생각은 정답 하나로 가를 수 없어요. 선생님과 함께 왜 그렇게 생각했는지 이야기해 봐요.</p></div>';
      } else {
        const fb = (s.feedback && s.feedback[S.my.choice]) || { safe: 'warn', feedback: '' };
        html += '<div class="s-reveal-card mine ' + fb.safe + '">' +
          '<div class="s-reveal-head"><span class="s-reveal-label">내가 고른 답</span><span class="s-reveal-tag">' + (SAFE_LABEL[fb.safe] || '') + '</span></div>' +
          '<p class="s-reveal-choice">' + (S.my.choice + 1) + '번 · ' + escapeHtml(s.choices[S.my.choice] || '') + '</p>' +
          '<p class="s-reveal-text">' + escapeHtml(fb.feedback || '') + '</p></div>';
      }
    } else {
      html += '<div class="s-reveal-card"><div class="s-reveal-head"><span class="s-reveal-label">이번 단계</span></div>' +
        '<p class="s-reveal-text">답하지 않았어요. 아래 해설을 읽고 함께 이야기해 봐요.</p></div>';
    }
    html += '<div class="s-reveal-card"><div class="s-reveal-head"><span class="s-reveal-label">' + (s.npcName || '하루') + '의 반응</span></div>' +
      '<p class="s-reveal-choice">' + escapeHtml(s.reactionText || '') + '</p></div>';
    if (s.key) {
      html += '<div class="s-reveal-key"><b>핵심</b>' + escapeHtml(s.key) + '</div>';
    }
    revealBox.innerHTML = html;
    if (S.my) {
      const waitText = waitBox.querySelector('p');
      if (waitText) waitText.textContent = '다음 단계를 기다리는 중…';
    }
  }

  function pickChoice(i) {
    if (!S.stage || S.my || S.phase !== 'ask') return;
    if (!send({ t: 'ans', choice: i })) { toast('연결이 끊겼어요. 새로고침해 주세요.', 3500); return; }
    S.my = { choice: i };
    renderStudent();
  }

  function send(obj) {
    if (!S.conn) return false;
    try { S.conn.send(obj); return true; } catch (e) { return false; }
  }

  /* ══════════════════════════════════════════════════════════════
     이벤트 연결
     ══════════════════════════════════════════════════════════════ */
  function bind() {
    /* 시작 화면 */
    $('#btn-role-host').addEventListener('click', startHost);
    $('#btn-role-student').addEventListener('click', function () {
      show('join');
      const c = new URLSearchParams(location.search).get('room');
      if (c) $('#join-code').value = c.toUpperCase();
      setTimeout(function () { $('#join-name').focus(); }, 80);
    });
    $('#btn-join-back').addEventListener('click', function () { show('landing'); });

    /* 학생 입장 */
    $('#join-form').addEventListener('submit', function (ev) {
      ev.preventDefault();
      const code = $('#join-code').value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
      const name = sanitizeName($('#join-name').value);
      if (code.length < 3) { setJoinStatus('방 코드를 확인해 주세요.', 'err'); return; }
      if (!name) { setJoinStatus('닉네임을 적어 주세요.', 'err'); return; }
      startStudent(code, name);
    });

    /* 교사 상단 */
    $('#btn-qr').addEventListener('click', function () {
      renderJoinPanel();
      $('#modal-qr').hidden = false;
    });
    $('#btn-copy').addEventListener('click', copyLink);
    $('#btn-copy2').addEventListener('click', copyLink);
    $('#btn-edit').addEventListener('click', openEditor);
    $('#btn-close-room').addEventListener('click', function () {
      if (!confirm('방을 닫을까요? 학생 화면도 함께 종료됩니다.')) return;
      broadcast({ t: 'bye' });
      H.conns.forEach(function (rec) { try { rec.conn.close(); } catch (e) {} });
      H.conns.clear();
      try { if (H.peer) H.peer.destroy(); } catch (e) {}
      H.peer = null;
      H.live = false;
      try { sessionStorage.removeItem(SS_ROOM); } catch (e) {}
      show('landing');
      try { history.replaceState(null, '', location.pathname); } catch (e) {}
    });

    /* 교사 진행 */
    $('#btn-reveal').addEventListener('click', doReveal);
    $('#btn-next').addEventListener('click', doNext);
    $('#btn-prev').addEventListener('click', function () {
      if (H.idx > 0) goStage(H.idx - 1);
      else toast('첫 단계예요.');
    });
    $('#btn-summary').addEventListener('click', openSummary);
    $('#btn-summary-close').addEventListener('click', function () { $('#overlay-summary').hidden = true; });
    $('#btn-summary-restart').addEventListener('click', function () {
      $('#overlay-summary').hidden = true;
      H.answers = {};
      H.revealed = {};
      H.idx = 0;
      H.phase = 'ask';
      renderAll();
      sendStage();
      broadcastTally();
      toast('1단계부터 다시 시작해요.');
    });

    /* 편집 */
    $('#modal-edit').addEventListener('click', function (ev) {
      if (ev.target === this) $('#modal-edit').hidden = true;
    });
    $('#edit-tabs').addEventListener('click', function (ev) {
      const b = ev.target.closest('button[data-i]');
      if (!b) return;
      editIdx = parseInt(b.dataset.i, 10) || 0;
      renderEditTabs();
      fillEditor();
    });
    const bindField = function (id, key) {
      const el = $('#' + id);
      if (!el) return;
      const ev = (el.tagName === 'SELECT' || el.type === 'checkbox') ? 'change' : 'input';
      el.addEventListener(ev, function () {
        const v = el.type === 'checkbox' ? el.checked : el.value;
        syncEditorField(key, v);
      });
    };
    bindField('e-title', 'title');
    bindField('e-part', 'part');
    bindField('e-goal', 'goal');
    bindField('e-npcname', 'npcName');
    bindField('e-mood', 'mood');
    bindField('e-lines', 'lines');
    bindField('e-question', 'question');
    bindField('e-extra', 'extraAllowed');
    bindField('e-expr', 'reactionExpr');
    bindField('e-reaction', 'reactionText');
    bindField('e-key', 'key');
    $('#e-choices').addEventListener('input', onChoiceEdit);
    $('#e-choices').addEventListener('change', onChoiceEdit);
    $('#e-choices').addEventListener('click', function (ev) {
      const b = ev.target.closest('button[data-del]');
      if (b) delChoice(parseInt(b.dataset.del, 10));
    });
    function onChoiceEdit(ev) {
      const el = ev.target;
      if (!el.dataset || !el.dataset.k) return;
      const row = el.closest('.edit-choice');
      if (!row) return;
      const idx = Array.prototype.indexOf.call($('#e-choices').children, row);
      syncChoice(idx, el.dataset.k, el.value);
    }
    $('#e-add').addEventListener('click', addChoice);
    $('#e-reset-stage').addEventListener('click', function () {
      if (!confirm('이 단계를 기본 시나리오로 되돌릴까요?')) return;
      H.scenario[editIdx] = defaultScenario()[editIdx];
      saveScenario();
      fillEditor();
      if (editIdx === H.idx) renderAll();
      toast('이 단계를 기본값으로 되돌렸어요.');
    });
    $('#e-reset-all').addEventListener('click', function () {
      if (!confirm('10단계 전체를 처음 상태로 되돌릴까요? 저장한 수정 내용이 사라집니다.')) return;
      H.scenario = defaultScenario();
      saveScenario();
      renderEditTabs();
      fillEditor();
      renderAll();
      sendStage();
      toast('전체 시나리오를 초기화했어요.');
    });
    $$('[data-close]').forEach(function (b) {
      b.addEventListener('click', function () {
        const id = b.dataset.close;
        const el = $('#' + id);
        if (el) el.hidden = true;
        if (id === 'modal-edit') sendStage();
      });
    });
    $('#modal-qr').addEventListener('click', function (ev) {
      if (ev.target === this) this.hidden = true;
    });

    /* 학생 */
    $('#s-choices').addEventListener('click', function (ev) {
      const b = ev.target.closest('button[data-choice]');
      if (!b) return;
      pickChoice(parseInt(b.dataset.choice, 10));
    });
    $('#s-extra-form').addEventListener('submit', function (ev) {
      ev.preventDefault();
      if (S.my || !S.stage || S.phase !== 'ask') return;
      const t = sanitizeText($('#s-extra-input').value, LIMIT_EXTRA);
      if (t.length < 2) { toast('두 글자 이상 적어 주세요.'); return; }
      if (!send({ t: 'ans', text: t })) { toast('연결이 끊겼어요. 새로고침해 주세요.', 3500); return; }
      S.my = { text: t };
      renderStudent();
    });
    $('#s-extra-input').addEventListener('input', function () {
      const n = this.value.length;
      $('#s-extra-count').textContent = n + ' / ' + LIMIT_EXTRA;
    });

    /* 링크로 바로 들어온 경우 */
    const room = new URLSearchParams(location.search).get('room');
    if (room) {
      const code = room.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
      show('join');
      $('#join-code').value = code;
      setTimeout(function () { $('#join-name').focus(); }, 120);
    }
  }

  function copyLink() {
    const url = joinUrl();
    const done = function () { toast('참여 링크를 복사했어요.'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done, fallback);
    } else fallback();
    function fallback() {
      const ta = document.createElement('textarea');
      ta.value = url;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { toast('링크: ' + url, 5000); }
      document.body.removeChild(ta);
    }
  }

  /* ══════════════════════════════════════════════════════════════
     시작
     ══════════════════════════════════════════════════════════════ */
  function init() {
    H.stageCount = 10;
    $('#landing-strip').innerHTML = defaultScenario().map(function (s) {
      return '<i class="' + (s.part === 'offline' ? 'o' : 'd') + '"></i>';
    }).join('');
    bind();

    /* 리허설·검증용 (URL에 debug=1일 때만) */
    if (new URLSearchParams(location.search).has('debug')) {
      H.scenario = loadScenario();
      window.NPCG = {
        host: H,
        student: S,
        scenario: function () { return H.scenario; },
        stage: function (i, phase) {
          const s = H.scenario[i] || defaultScenario()[i];
          return {
            part: s.part, title: s.title, goal: s.goal, npcName: s.npcName,
            lines: s.lines, question: s.question,
            choices: s.choices.map(function (c) { return c.text; }),
            extraAllowed: s.extraAllowed !== false,
            reactionExpr: s.reactionExpr, reactionText: s.reactionText, key: s.key,
            feedback: phase === 'reveal' ? s.choices.map(function (c) { return { safe: c.safe, feedback: c.feedback }; }) : null
          };
        },
        feed: function (msg) { handleStudentData(msg, function () {}); },
        setMy: function (v) { S.my = v; renderStudent(); },
        addSample: function (name, choice, text) {
          const m = answersFor(H.idx);
          const key = 'sample-' + name + '-' + Math.random().toString(36).slice(2, 6);
          m.set(key, { name: name, choice: typeof choice === 'number' ? choice : null, text: text || null });
          H.conns.set(key, { conn: { send: function () {} }, name: name });
          renderTop();
          renderTally();
          renderExtras();
        },
        clearSamples: function () { H.answers = {}; H.conns.clear(); renderTop(); renderTally(); renderExtras(); }
      };
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
