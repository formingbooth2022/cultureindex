/* 컬처 인덱스·작은 우주 카카오톡 챗봇 스킬 서버 (Cloudflare Workers)
 * 카카오 챗봇 관리자센터의 스킬이 이 주소로 POST를 보내면, 누리집의 이번 주 목록에서
 * 말한 동네·날짜·분야·나이에 맞는 곳을 골라 카드로 돌려준다.
 * - 주소 하나로 두 채널을 맡는다: 컬처 인덱스는 /ci, 작은 우주는 /su
 * - 키와 토큰이 없다. 행사 정보는 누리집 공개 파일만 읽는다.
 * - 맞춤 추천을 위해 이용자가 알려 준 닉네임, 지역, 관심사(작은 우주는 아이 나이도)만 D1(연결 이름 DB)에 둔다.
 *   대화 내용은 저장하지 않는다. DB가 연결되지 않았거나 고장 나면 이름을 묻지 않는 예전 방식으로 답한다.
 * - 시험: 저장소 맨 위에서 node tools/kakao/test.mjs
 */
const CONF = {
  ci: { site: 'https://cultureindex.co.kr', name: '컬처 인덱스', unit: '편', thing: '공연과 전시', go: '볼 수 있는', icon: '🎭',
    hello: '안녕하세요, 컬처 인덱스예요 🎭\n이번 주엔 뭘 보러 갈까요?\n\n아래에서 고르거나 동네 이름을 보내 주세요.',
    first: '안녕하세요, 컬처 인덱스예요 🎭\n이번 주 볼 만한 공연과 전시를 취향에 맞게 골라 드려요.\n\n세 가지만 물어볼게요.\n먼저, 어떻게 불러 드릴까요?',
    ask: '무엇을 볼까요?', mine: ['이번 주엔 이런 작품 어때요? 🎭', '취향에 맞는 작품을 모았어요 💛'],
    nicks: ['커튼콜 요정', '맨 앞줄 관객', '미술관 산책가', '무대 뒤 고양이', '앙코르 요정', '주말의 관객'],
    steps: ['nick', 'area', 'like'], likes: ['전시', '연극·뮤지컬', '음악·콘서트', '무용·발레', '축제·행사'],
    menu: [['🔥 요즘 화제작', '지금 화제인 공연과 전시', '요즘 화제작'], ['📍 동네에서 찾기', '가까운 공연장과 미술관', '지역 고르기'], ['🎁 무료로 보기', '이번 주말 무료 공연과 전시', '이번 주말 무료'], ['🧒 아이와 함께 보기', '5세도 볼 수 있는 작품', '이번 주말 아이와'], ['📰 새 소식 읽기', '새로 올라온 기사', '새 소식']],
    quick: [['🗓️ 오늘', '오늘'], ['🎈 이번 주말', '이번 주말'], ['🖼️ 전시', '전시'], ['🎭 공연', '공연'], ['🎪 축제·행사', '축제·행사']],
    /* '…는 뭔가요?'에 이어 붙는 글과 사진. 사실은 소개 페이지(about.html)에 있는 것만 쓰고, 사진에는 출처를 적는다. */
    more: '컬처 인덱스에서 이런 걸 할 수 있어요.\n\n🔎 찾기\n지역, 날짜, 장르, 가격으로 공연과 전시를 찾아요. 서울만이 아니라 전국 17개 시도를 함께 살펴요.\n\n📰 기사 읽기\n어떤 작품인지, 누구와 보면 좋은지 읽고 정해요.\n\n✨ 맞춤 추천\n동네와 관심사를 알려 주면 가까운 곳부터 골라 드려요.\n\n🙌 소식 보내기\n예술가와 단체가 준비 중인 공연과 전시를 직접 알릴 수 있어요.\n\n✅ 날짜, 장소, 가격, 관람 연령은 KOPIS 같은 공공데이터와 공식 안내에서 확인해요.\n\n맨 위 사진은 뮤지컬 〈광화문 연가〉예요. (KOPIS 공연 소개 이미지)',
    show: [
      ['연극과 뮤지컬', '큰 뮤지컬부터 소극장 연극까지\n사진: 오페라의 유령, KOPIS', 'photos/KOPIS-PF302842-1.jpg', '연극·뮤지컬 보기', '연극·뮤지컬'],
      ['전시', '미술관과 박물관, 동네 갤러리까지\n그림: 모네 〈국회의사당, 석양〉, 위키미디어 공용', 'photos/MAN-NMK-3763678-1.jpg', '전시 보기', '전시'],
      ['무용과 발레', '발레, 현대무용, 한국무용\n사진: 유니버설발레단 호두까기인형, KOPIS', 'photos/KOPIS-PF303402-1.jpg', '무용·발레 보기', '무용·발레'],
      ['축제와 행사', '지금 열리는 전국의 축제\n사진: 2024년 광화문마켓, 서울관광재단', 'photos/ref-gwh.jpg', '축제·행사 보기', '축제·행사'],
    ],
    faq: [
      ['컬처 인덱스는 뭔가요?', /인덱스.*(뭐|뭔|무슨|어떤)|(뭐|뭔|무슨|어떤).*(사이트|채널|인덱스)|너 ?(누구|뭐)|소개해/, '전국의 공연과 전시를 소개하는 주간 문화예술 매거진이에요 🎭\n\n매주 토요일을 기준으로 한 호씩 엮어요. 이번 주에 무엇이 열리는지 찾고, 왜 볼 만한지 읽고, 갈 곳을 정해 보세요.', [['홈페이지 보기', '/'], ['소개 더 읽기', '/about.html'], ['새 기사 읽기', '', '새 소식']], 'hello.jpg'],
      ['무료는 뭐가 있나요?'],
      ['예매는 어떻게 하나요?', /예매|예약|티켓|표 ?(는|를|어디)/, '공식 예매처에서 바로 예매하면 돼요 🎫\n\n1. 보고 싶은 작품을 찾아요.\n2. 카드에서 \'예매·안내 보기\'를 눌러요.\n3. 예매처나 공연장, 미술관에서 날짜와 좌석을 골라요.\n\n컬처 인덱스가 표를 직접 팔지는 않아요. 취소와 환불은 예매한 곳에 문의하세요.', [['이번 주말 작품 보기', '', '이번 주말'], ['홈페이지에서 찾기', '/#all']], 'booking.png'],
      ['이용료가 있나요?', /이용료|사용료|유료|회원 ?가입|가입해/, '컬처 인덱스는 모두 무료예요 🙆\n가입하지 않아도 기사와 찾기, 챗봇을 다 쓸 수 있어요.\n\n관람료는 작품마다 달라요. 카드에 가격을 적어 두었으니 가기 전에 견줘 보세요. 돈을 내지 않고 볼 수 있는 공연과 전시만 모아 볼 수도 있어요.', [['무료 작품만 보기', '', '무료'], ['홈페이지 보기', '/']], 'price.png'],
      ['정보는 믿을 수 있나요?', /믿을|출처|어디서 (가져|온)|정확/, '공공데이터와 공식 안내에서 확인한 것만 적어요 ✅\n\n공연예술통합전산망(KOPIS)과 공연장, 미술관, 공식 예매처의 안내를 바탕으로 써요. 틀린 내용은 고치고 기사 아래에 남겨요.\n\n날짜와 가격은 바뀔 수 있어요. 출발하기 전에 공식 안내를 한 번 더 확인하세요.', [['만드는 방법 보기', '/about.html'], ['고칠 내용 알리기', '/pages/correction.html']], 'trust.png'],
      ['메일로도 받을 수 있나요?', /메일|뉴스레터|구독/, '네, 무료로 받을 수 있어요 💌\n\n지역과 관심 분야를 고르면 이번 주말 볼 만한 작품을 목요일 아침에 보내 드려요. 금요일에 약속을 잡고 주말에 보러 가기 좋은 때예요.\n\n받고 싶지 않으면 언제든 그만 받을 수 있어요.', [['메일 신청하기', '/#mail']], 'mail.png'],
      ['우리 공연도 실리나요?', /실리|실어|홍보|제보|등록하|소개하고 싶/, '네, 준비 중인 공연과 전시 소식을 보내 주세요 🙌\n\n이름이 덜 알려진 작품도 관객에게 닿을 수 있도록 창구를 열어 두었어요. 날짜와 장소, 가격, 관람 연령, 사진, 공식 안내 주소가 있으면 좋아요.\n\n보내실 항목은 홈페이지에 정리해 두었어요.', [['소식 보내기', '/#submit'], ['협업 안내 보기', '/about.html#contact']], 'submit.png'],
      ['내 정보는 어디에 쓰나요?', /개인 ?정보|내 ?정보.*(어디|왜|쓰|저장)/, '닉네임, 지역, 관심사는 추천할 때만 써요 🔒\n\n홍대에 산다고 알려 주면 홍대에서 가까운 작품부터 보여 드리는 식이에요. 대화 내용은 저장하지 않아요. 1년 동안 안 쓰면 정보도 지워요.\n\n아래 버튼으로 지금 확인하거나 지울 수 있어요.', [['내 정보 보기', '', '내 정보'], ['내 정보 지우기', '', '내 정보 지우기'], ['개인정보 안내', '/pages/privacy.html']], 'privacy.png'],
      ['직접 문의하고 싶어요', /문의|상담|상담원|사람이랑|연락처|전화/, '메일로 보내 주세요 ✉️\ncultureindex.kr@gmail.com\n\n공연·전시 소식, 함께 만드는 기획, 홍보 게재, 고칠 내용까지 모두 받아요. 어떤 일인지 짧게 적어 주세요.\n\n이 대화방에서는 챗봇이 답하고 있어서 사람이 직접 답하기는 어려워요.', [['문의 안내 보기', '/about.html#contact']], 'contact.png'],
    ] },
  su: { site: 'https://smalluniverse.co.kr', name: '작은 우주', unit: '곳', thing: '', go: '갈 수 있는', icon: '🎈',
    hello: '안녕하세요, 작은 우주예요 ⭐\n이번 주엔 아이와 어디로 갈까요?\n\n아래에서 고르거나 "잠실 5세"처럼 보내 주세요.',
    first: '안녕하세요, 작은 우주예요 ⭐\n우리 아이 나이에 맞는 공연과 체험을 골라 드려요.\n\n네 가지만 물어볼게요.\n먼저, 어떻게 불러 드릴까요?',
    ask: '어디로 갈까요?', mine: ['이번 주엔 여기 어때요? 🎈', '아이가 좋아할 만한 곳을 모았어요 💛'],
    nicks: ['우주 탐험가', '달토끼', '별똥별', '은하수 여행자', '꼬마 행성', '별자리 지기'],
    steps: ['nick', 'area', 'age', 'like'], likes: ['공연', '전시', '놀이·체험', '배움·클래스', '책·그림책', '축제·행사'],
    menu: [['🧒 나이로 찾기', '우리 아이가 갈 수 있는 곳', '아이 나이로 찾기'], ['📍 동네에서 찾기', '집에서 가까운 곳', '지역 고르기'], ['🎈 이번 주말 갈 곳', '공연, 전시, 체험을 한 번에', '이번 주말'], ['⛄ 겨울 놀이터', '눈썰매장과 스케이트장', '겨울 놀이터'], ['✏️ 신청하러 가기', '지금 신청할 수 있는 수업', '신청 받는 곳']],
    quick: [['🎁 무료', '무료'], ['🎨 어린이 문화센터', '어린이 문화센터'], ['🛍️ 쇼핑몰·백화점', '쇼핑몰·백화점'], ['🔬 과학관·박물관', '과학관·박물관'], ['📚 도서관', '도서관'], ['📰 새 소식', '새 소식']],
    /* '…는 뭔가요?'에 이어 붙는 글과 사진. 사실은 소개 페이지(about.html)에 있는 것만 쓰고, 사진에는 출처를 적는다. */
    more: '왜 이름이 작은 우주일까요? 🪐\n\n아이는 작지만 그 안의 호기심은 끝을 알 수 없어요. 객석에서 숨죽인 순간, 그림 앞에서 꺼낸 엉뚱한 질문 하나가 아이의 우주를 조금씩 넓혀요.\n\n우리는 이런 시간도 배움이라고 믿어요. 공연을 보며 다른 사람의 마음을 헤아리고, 전시를 보며 세상을 새롭게 바라보게 되니까요.\n\n작은 우주가 바라는 세상\n· 어디에 살든 가까이에서 문화를 만나는 세상\n· 아이의 질문을 어른도 함께 궁금해하는 세상\n· 서로 다른 우주가 저마다의 빛으로 자라는 세상\n\n그 시작이 이번 주말, 아이와 함께 나서는 짧은 나들이면 좋겠어요.\n\n맨 위 사진: 공연 〈건전지 엄마〉, KOPIS 공연 소개 이미지',
    show: [
      ['인형극과 뮤지컬', '아이가 처음 만나는 무대\n사진: 권정생 옴니버스 인형극, KOPIS', 'photos/KOPIS-PF308443-1.jpg', '공연 보기', '공연'],
      ['아이와 볼 전시', '보고 만지며 노는 전시\n사진: 국립중앙박물관 어린이박물관(2015), 전한·코리아넷, CC BY-SA 2.0', 'photos/place-nmkids.jpg', '전시 보기', '전시'],
      ['과학관과 박물관', '비 오는 날에도 하루 종일\n사진: 국립어린이박물관 누리집', 'photos/place-ncm-0.jpg', '과학관·박물관 보기', '과학관·박물관'],
      ['도서관', '책 읽기와 무료 수업\n사진: 별마당 도서관 수원, 이정우·문화체육관광부, CC BY-SA 4.0', 'photos/place-byeolmadang-suwon.jpg', '도서관 보기', '도서관'],
      ['어린이 문화센터', '만들기와 놀이, 배움 수업\n사진: 화성시어린이문화센터 누리집', 'photos/place-hs-kids-0.jpg', '문화센터 보기', '어린이 문화센터'],
      ['겨울 놀이터', '눈썰매장과 스케이트장\n사진: 2015년 서울광장, Republic of Korea, CC BY-SA 2.0', 'photos/place-rink3.jpg', '겨울 놀이터 보기', '겨울 놀이터'],
    ],
    faq: [
      ['작은 우주는 뭔가요?', /우주.*(뭐|뭔|무슨|어떤)|(뭐|뭔|무슨|어떤).*(사이트|채널|우주)|너 ?(누구|뭐)|소개해/, '작은 우주는 아이와 갈 공연, 전시, 체험을 매주 모아 전하는 어린이 문화 신문이에요 ⭐\n\n아이 안에는 저마다 다른 세계가 있어요. 그 세계를 소중히 여기고 더 넓어지도록 돕고 싶다는 뜻을 이름에 담았어요.', [['홈페이지 보기', '/'], ['소개 더 읽기', '/about.html'], ['아이 나이로 찾기', '', '아이 나이로 찾기']], 'hello.jpg', '아이 한 명이 하나의 작은 우주예요'],
      ['무료는 뭐가 있나요?'],
      ['몇 살부터 갈 수 있나요?', /몇 ?살|나이 ?제한|관람 ?(나이|연령)/, '영유아부터 중학생까지 갈 곳이 있어요 🧒\n\n· 영유아: 처음 만나는 공연과 놀이\n· 유치: 인형극, 뮤지컬, 체험\n· 초등: 전시, 과학관, 예술 수업\n· 중학: 스스로 고르는 공연과 전시\n\n"잠실 5세"처럼 동네와 나이를 보내면 그 나이에 맞는 곳만 보여 드려요.', [['0~4세', '', '0~4세'], ['5~7세', '', '5~7세'], ['초등학생', '', '초등학생']], 'age.png'],
      ['신청은 어떻게 하나요?', /(신청|예매|예약|접수).*(어떻게|어디|방법|하나요)|티켓/, '공식 안내에서 바로 신청하면 돼요 ✏️\n\n1. 가고 싶은 곳을 찾아요.\n2. 카드에서 \'예매·안내 보기\'를 눌러요.\n3. 예매처나 도서관, 박물관 안내에서 신청해요.\n\n인기 있는 수업은 일찍 마감되기도 해요. 지금 신청을 받는 곳만 모아 볼 수 있어요.', [['신청 받는 곳 보기', '', '신청 받는 곳'], ['홈페이지에서 찾기', '/#all']], 'apply.png'],
      ['이용료가 있나요?', /이용료|사용료|유료|회원 ?가입|가입해/, '작은 우주는 모두 무료예요 🙆\n가입하지 않아도 기사와 찾기, 챗봇을 다 쓸 수 있어요.\n\n공연과 체험 가격은 곳마다 달라요. 카드에 가격을 적어 두었으니 가기 전에 견줘 보세요. 돈을 내지 않고 갈 수 있는 곳만 모아 볼 수도 있어요.', [['무료로 갈 곳 보기', '', '무료'], ['홈페이지 보기', '/']], 'price.png'],
      ['정보는 믿을 수 있나요?', /믿을|출처|어디서 (가져|온)|정확/, '공식 안내에서 확인한 것만 적어요 ✅\n\n공연예술통합전산망(KOPIS)과 시·구청, 도서관, 문화재단의 안내를 바탕으로 써요. 틀린 내용은 정해진 절차에 따라 고쳐요. 아이와 보호자의 반응을 지어내지도 않아요.\n\n시간과 가격은 바뀔 수 있으니 출발하기 전에 한 번 더 확인하세요.', [['만드는 방법 보기', '/about.html'], ['고칠 내용 알리기', '/pages/correction.html']], 'trust.png'],
      ['메일로도 받을 수 있나요?', /메일|뉴스레터|구독/, '네, 무료로 받을 수 있어요 💌\n\n지역과 아이 나이를 고르면 이번 주말 갈 만한 곳을 목요일 아침에 보내 드려요. 주말이 오기 전에 아이와 함께 골라 보세요.\n\n받고 싶지 않으면 언제든 그만 받을 수 있어요.', [['메일 신청하기', '/#mail']], 'mail.png'],
      ['내 정보는 어디에 쓰나요?', /개인 ?정보|내 ?정보.*(어디|왜|쓰|저장)/, '닉네임, 지역, 아이 나이, 관심사는 추천할 때만 써요 🔒\n\n잠실에 사는 5세라고 알려 주면 잠실에서 가깝고 5세에 맞는 곳부터 보여 드리는 식이에요. 대화 내용은 저장하지 않아요. 1년 동안 안 쓰면 정보도 지워요.\n\n아래 버튼으로 확인하거나 지울 수 있어요.', [['내 정보 보기', '', '내 정보'], ['내 정보 지우기', '', '내 정보 지우기'], ['개인정보 안내', '/pages/privacy.html']], 'privacy.png'],
      ['직접 문의하고 싶어요', /문의|상담|상담원|사람이랑|연락처|전화|제보|홍보/, '메일로 보내 주세요 ✉️\nsmalluniverse.kr@gmail.com\n\n어린이 행사 소식, 함께 만드는 기획, 홍보 게재, 고칠 내용까지 모두 받아요. 행사 소식에는 날짜와 장소, 관람 나이, 가격을 적어 주세요.\n\n이 대화방에서는 챗봇이 답하고 있어서 사람이 직접 답하기는 어려워요.', [['문의 안내 보기', '/about.html#contact']], 'contact.png'],
    ] },
};
const PER = 5; /* 한 번에 보여 주는 카드 수 */

/* ── 아래 규칙은 누리집 index.html에서 그대로 옮긴 것이다. 누리집을 고치면 함께 고친다. ── */
const MEGU=['동대문','서대문','영등포','강남','강동','강북','강서','관악','광진','구로','금천','노원','도봉','동작','마포','서초','성동','성북','송파','양천','용산','은평','종로','중랑','중구'];
const MEVGU=[[/예술의전당/,'서초'],[/세종문화회관|성균소극장|북촌창우극장|경복궁아트홀|대학로|혜화|아르코|마로니에/,'종로'],[/국립극장|남산국악당|명동|정동|서울시청|덕수궁/,'중구'],[/꿈의숲아트센터/,'강북'],[/어린이대공원|능동|나루아트센터|유니버설아트센터/,'광진'],[/롯데월드|샤롯데|올림픽공원|잠실/,'송파'],[/국립중앙박물관|블루스퀘어|한남/,'용산'],[/홍대|합정|상암|망원/,'마포'],[/광림아트센터|건설회관|코엑스|삼성동|선릉/,'강남'],[/서울라이티움|서울숲|성수/,'성동'],[/영산아트홀|여의도|문래/,'영등포'],[/마곡|LG아트센터 서울/,'강서'],[/천호/,'강동'],[/신림/,'관악'],[/노원|상계/,'노원'],
[/링크아트센터|링크더스페이스|나인진홀|봄날아트홀|스케치홀|서연아트홀|유니플렉스|여행자극장|설렘아트홀|서울연극창작센터|레드루즈|라온씨어터|씨어터조이|도토리씨어터|아트포레스트|시윤아트홀|지즐소극장|예스24 ?스테이지|티오엠|예술가의 집|인사아트|아라아트|노화랑|국립현대미술관 서울|국립고궁박물관|서울공예박물관|구름아래소극장|브이씨어터|업스테이지|제이원 씨어터|더 씨어터|한바탕 소극장|동숭|R&J씨어터|씨어터 쿰|소극장 창덕궁|JCC 아트센터|드림아트센터|자유극장|아트원씨어터|대학로|두산아트센터|플러스씨어터|자유소극장|학전|굿씨어터|해오름|열린극장|소극장 혜화당/,'종로'],
[/금호아트홀 연세|연세대학교|이화여자대학교|모두예술극장|신촌/,'서대문'],[/서강대|무신사 개러지/,'마포'],[/롯데콘서트홀/,'송파'],[/국립국악원|반포심산|국립중앙도서관|서초/,'서초'],
[/명보아트홀|충무아트센터|서울시립미술관|CKL스테이지|정동극장/,'중구'],[/일신홀|후암스테이지|용산아트홀/,'용산'],[/KBS스포츠월드|KBS아레나/,'강서'],[/entry55|사당/,'동작'],
[/석관동|국민대학교|미아리|NOL 서경스퀘어|서경대/,'성북'],[/서울대학교/,'관악'],[/뚝섬/,'광진'],[/김근태기념도서관|서울시립 사진미술관|창동/,'도봉'],[/서서울미술관/,'금천'],[/경운박물관|세우아트센터|압구정|청담|도산/,'강남'],
[/안똔체홉|피카소소극장|연우소극장|선돌극장|미마지아트센터|민송아트홀|블라인드아트홀|정극장|보라 ?아트홀|초록씨어터|나온씨어터|파랑씨어터|극장 봄|코델아트홀|플랫폼74|JS아트홀|틴틴홀|하마씨어터|상명아트홀|루미나아트홀|올웨이즈 ?씨어터|제나아트홀|한성아트홀|콘텐츠박스|아스가르드|댕로홀|에이치씨어터|라온아트홀|컬쳐씨어터|뜻밖의 극장|et theatre|큐씨어터|SH아트홀|소극장 공유|명륜아트홀|아루또소극장|예그린씨어터|해피씨어터|비유아트홀|지인시어터|다케이씨어터|서울돈화문국악당|통의동|서울아트센터|옵신 스페이스|부암아트홀/,'종로'],
[/삼일로창고극장|장충체육관|남산골한옥마을/,'중구'],[/산울림소극장|롤링홀|웨스트브릿지|성미산마을극장|상상마당 B4|연남스페이스|CJ아지트 광흥창|맥거핀 서교|채널 1969|클럽 프리버드/,'마포'],
[/한전아트센터/,'서초'],[/GS아트센터|백암아트홀|한국문화의집|KOUS|상상마당 대치/,'강남'],[/현대카드 언더스테이지/,'용산'],[/예스24 라이브홀|세종대학교/,'광진'],
[/삼청각|고려대학교/,'성북'],[/경희대학교|휘경/,'동대문'],[/KBS \[본관\]|KBS홀/,'영등포'],[/연희예술극장/,'서대문']];
const MEZONE={'강북':'종로 중구 용산 성동 광진 동대문 중랑 성북 강북 도봉 노원','강서':'은평 서대문 마포 양천 강서 구로 금천 영등포','강남':'동작 관악 서초 강남','강동':'송파 강동'};
const meGu=(c,v)=>{const t=((c||'')+' '+(v||'')).replace(/^서울\s*/,'');const g=MEGU.find(x=>t.includes(x))||(MEVGU.find(([r])=>r.test(t))||[])[1];return g||''};
const meZone=(c,v)=>{const g=meGu(c,v);if(!g)return '';for(const z in MEZONE)if(MEZONE[z].split(' ').includes(g))return z;return ''};
const MEGG='수원 고양 용인 성남 부천 화성 안산 남양주 안양 평택 시흥 파주 의정부 김포 광명 군포 하남 오산 이천 양주 안성 구리 포천 의왕 양평 여주 동두천 과천 가평 연천 광주'.split(' ');
const meGg=(c,v)=>{const t=(c||'')+' '+(v||'');return MEGG.find(k=>t.includes(k))||''};
const meRegOk=(key,r,c,v)=>{if(!key)return true;const[a,b]=key.split(':');if(r!==a)return false;if(!b)return true;if(a==='서울')return meZone(c,v)===b;if(a==='경기')return meGg(c,v)===b;return true};
const meRegLabel=key=>{if(!key)return '전국';const[a,b]=key.split(':');return b?a+' '+b+(a==='서울'?'권':''):a};
const meFix=r=>/전남광주|광주·전남|^광주$|^전남$/.test(r||'')?'광주·전남':(r||'');
const NOT_EX=/전시 ?해설|도슨트|해설 ?(운영|예약|사전|프로그램)|\(단체\)|단체 ?관람|온라인|견학|체험 ?예약|예약 ?안내|개인 ?예약|체험관\]/,
NOT_EV=/교육|교실|강좌|강의|강연|수강|아카데미|스쿨|세미나|포럼|컨퍼런스|학술|간담|설명회|박람회|북큐레이션|인사이트|라이브러리|견학|답사|탐방|탐험대|숲길|치유|산림|생태|새들|걷기|할인|세일|접수|신청|모집|공모|클래스|클리닉|프로그램|체험|단체|온라인|ZOOM|팟캐스트|독서|토론|도슨트|해설|투어|Tours|스마트팜|퓨처랩|과학관|연구소|정원지원|가드닝|만들기|종이접기|3D펜|팔찌|보드게임|블럭|활쏘기|드로잉|공예|메이킹|활동지|캠프|워크숍|돌봄|기부|입장예약|오픈스튜디오|프리프로덕션|소공인|푸드|방문의 해|제작 원데이|포춘쿠키|바닥분수/,
EV_OK=/마켓|빛초롱|빛축제|빛예술제|불꽃|해맞이|해넘이|제야|타종|카운트다운|스케이트|눈썰매/;
const same=o=>o.n.replace(/&[a-z]+;/g,'').replace(/^\s*[[(][^\])]*[\])]|\s*[[(][^\])]*[\])]\s*$/g,'').replace(/20\d\d(-20\d\d)?년?|제\s*\d+회|뮤지컬|연극|서울|축제|[^0-9A-Za-z가-힣]/g,'')+'|'+(o.r||'')+'|'+(o.ed||'');
/* ── 옮긴 규칙 끝 ── */

const SIDO = ['서울', '경기', '인천', '부산', '대구', '대전', '울산', '세종', '강원', '충북', '충남', '전북', '경북', '경남', '제주'];
const LONG = { '충청북도': '충북', '충청남도': '충남', '전라북도': '전북', '전라남도': '전남', '경상북도': '경북', '경상남도': '경남' };
const GENRE = {
  ci: [[/연극|뮤지컬/, ['연극·뮤지컬']], [/음악|클래식|콘서트|연주회/, ['음악']], [/무용|발레/, ['무용']], [/전시|미술관/, ['전시']], [/축제|행사/, ['축제', '행사']], [/공연/, ['음악', '연극·뮤지컬', '무용']]],
  su: [[/공연|연극|뮤지컬|인형극/, ['공연']], [/전시/, ['전시']], [/책/, ['그림책', '책·그림책']], [/클래스|강좌|수업|배움/, ['배움·클래스']], [/체험|놀이/, ['놀이·체험', '몸놀이·스포츠']], [/축제|행사/, ['축제·행사']]],
};
const KIND = [[/눈썰매|썰매|스케이트|물놀이|겨울/, '겨울 놀이터'], [/백화점|쇼핑몰|스타필드|몰$/, '쇼핑몰·백화점'], [/문화센터/, '어린이 문화센터'], [/과학관|박물관/, '과학관·박물관'], [/도서관/, '도서관'], [/리조트|호텔/, '리조트'], [/놀이공원|테마파크/, '놀이공원'], [/예술교육/, '예술교육']];
/* 서울에서 많이 찾는 곳과 그 구. 안내 문구의 예시로 돌아가며 나오고, 적어 보내면 그 구에서 찾는다. */
const SPOT = { '홍대': '마포', '용산': '용산', '강남': '강남', '잠실': '송파', '성수': '성동', '대학로': '종로', '여의도': '영등포', '광화문': '종로', '이태원': '용산', '압구정': '강남', '신촌': '서대문', '건대': '광진', '명동': '중구', '합정': '마포' };
const some = (L, n) => { L = L.slice(); const out = []; while (out.length < n && L.length) out.push(L.splice(Math.floor(Math.random() * L.length), 1)[0]); return out; };
const spots = n => some(Object.keys(SPOT), n);
const eg = () => `"${spots(1)[0]}"처럼`;
const wa = w => w + ((w.charCodeAt(w.length - 1) - 0xAC00) % 28 > 0 ? '과' : '와');
const both = L => L.length === 2 ? `${wa(L[0])} ${L[1]}` : L.join(', ');
/* 이모티콘은 뜻이 있을 때 한 답에 하나만 쓴다 */
const ICON = { '전시': '🖼️', '공연': '🎭', '연극·뮤지컬': '🎭', '음악': '🎵', '음악·콘서트': '🎵', '무용': '🩰', '무용·발레': '🩰', '축제·행사': '🎪', '놀이·체험': '🛝', '배움·클래스': '✏️', '책·그림책': '📚', '그림책': '📚', '겨울 놀이터': '⛄', '쇼핑몰·백화점': '🛍️', '어린이 문화센터': '🎨', '과학관·박물관': '🔬', '도서관': '📚', '리조트': '🏨', '놀이공원': '🎡', '예술교육': '🎨' };
const tag = w => ICON[w] ? [`${ICON[w]} ${w}`, w] : w;
const addD = (s, n) => new Date(Date.parse(s + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const md = s => s ? `${+s.slice(5, 7)}월 ${+s.slice(8)}일` : '';
const cut = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const plain = s => String(s || '').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&middot;/g, '·').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');

/* 파일은 10분 동안 기억한다. 새로 받지 못하면 전에 받은 것을 쓴다. */
const MEM = new Map();
async function get(url, make = x => x) {
  const m = MEM.get(url);
  if (m && Date.now() - m.at < 6e5) return m.v;
  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error(r.status);
    const v = make(await r.json());
    MEM.set(url, { at: Date.now(), v });
    return v;
  } catch (e) { if (m) return m.v; throw e; }
}

/* 두 누리집의 행사를 한 모양으로 맞춘다 */
function shape(j) {
  const L = j.rows ? j.rows.map(r => {
    const x = Object.fromEntries(j.cols.map((c, i) => [c, r[i]]));
    return { id: x.id, n: x.t, g: x.g, sd: x.sd, ed: x.ed, r: x.r, c: x.c, v: x.v, p: x.p, pm: x.pm, a: x.age, u: x.u, img: x.pi, dy: x.dy, tm: x.tm };
  }) : j.ev.map(x => ({ id: x.id, n: x.n, g: x.g, sd: x.sd, ed: x.ed, r: x.r, c: x.c, v: x.v, p: x.p, pm: x.pm, a: x.a, u: x.u, img: /^https:.*[^/]$/.test(x.pi || '') ? x.pi : x.img, ages: x.ages, kind: x.kind, apply: x.apply, tm: (x.t || []).join(', ') }));
  const seen = new Set();
  return L.map(o => ({ ...o, n: plain(o.n), v: plain(o.v), c: o.c || '', r: meFix(o.r), free: o.pm === 0 || (/무료/.test(o.p || '') && !(o.pm > 0)) }))
    .filter(o => { if (!j.rows || /^(KOPIS|NOL)-/.test(o.id)) return true; if (o.g === '전시') return !NOT_EX.test(o.n); return /^(행사|축제|기타)$/.test(o.g) ? EV_OK.test(o.n) && !/교육/.test(o.n) : !NOT_EV.test(o.n + ' ' + o.v); })
    .filter(o => { const k = same(o); if (k[0] === '|') return true; if (seen.has(k)) return false; seen.add(k); return true; });
}

/* 월요일이 되면 다음 토요일 호로 넘어간다. 그 호가 아직 없으면 가장 가까운 앞 호를 쓴다. */
async function week(site) {
  const T = today(), dow = new Date(T + 'T00:00:00Z').getUTCDay() || 7, sat = addD(T, 6 - dow);
  const I = (await get(site + '/data/issues.json')).issues.slice().sort((a, b) => a.date < b.date ? 1 : -1);
  const it = I.find(x => x.date <= sat) || I[I.length - 1];
  return { T, sat, mon: addD(sat, -5), sun: addD(sat, 1), same: it.date === sat, L: await get(`${site}/data/all_${it.no}.json`, shape) };
}

/* 보낸 말에서 동네를 찾는다: 시도, 서울 권역과 구, 경기 시군, 읍면동 */
async function area(t, site) {
  for (const k in LONG) t = t.replace(k, LONG[k]);
  const W = t.split(/[\s,·]+/).filter(Boolean).map(w => w.replace(/(에서|에|으로|로|근처|쪽)$/, '') || w);
  const sp = !/서울 ?강남|강남권/.test(t) && !W.some(w => w !== '서울' && SIDO.includes(w)) && [...t.split(/[\s,·]+/), ...W].map(w => w.replace(/(입구)?역$|입구$/, '')).find(w => SPOT[w]);
  if (sp) return { key: '서울:' + zoneOf(SPOT[sp]), near: SPOT[sp], label: sp, wide: `서울 ${zoneOf(SPOT[sp])}권`, only: true, spot: true, say: sp };
  const z = Object.keys(MEZONE).find(k => t.includes(k + '권') || new RegExp(`서울 ?${k}(?!구)`).test(t) || W.includes(k));
  if (z) return { key: '서울:' + z, label: `서울 ${z}권`, say: '서울 ' + z };
  if (/전남|광주전남/.test(t) || (/광주/.test(t) && !/경기 ?광주/.test(t))) return { key: '광주·전남', label: '광주·전남', say: '광주·전남' };
  let D = {};
  try { D = await get(site + '/data/dong.json'); } catch (_) {}
  const sd = SIDO.find(s => W.some(w => w.startsWith(s) && !/[동읍면]$/.test(w)));
  let best = null;
  for (const w of W) {
    if (w.length < 2 || SIDO.includes(w) || /^(공연|전시|무료|오늘|내일|주말|아이|행사|축제|소식)$/.test(w)) continue;
    const names = new Set([w, w.replace(/제?\d+동$/, '동')]);
    for (const k in D) {
      const [r, ...g] = k.split(' ');
      if (sd && meFix(r) !== sd) continue;
      const sgg = g.some(x => x === w || (x.length > 2 && x.replace(/[시군구]$/, '') === w));
      if (!sgg && !D[k].split(' ').some(x => names.has(x))) continue;
      const s = (sgg ? 10 : 0) + (r === '서울' ? 2 : r === '경기' ? 1 : 0);
      if (!best || s > best.s) best = { s, k, r, g, w, sgg };
    }
  }
  if (best) {
    const { r, g, w, sgg } = best, say = `${meFix(r)} ${w}`;
    if (r === '서울') { const u = g[0].length > 2 ? g[0].replace(/구$/, '') : g[0], q = zoneOf(u); return { key: '서울:' + q, near: u, label: sgg ? `서울 ${g[0]}` : `${w}(서울 ${g[0]})`, wide: `서울 ${q}권`, only: sgg, say }; }
    if (r === '경기') { const c = g[0].replace(/[시군]$/, ''); return { key: '경기:' + c, label: sgg ? '경기 ' + c : `${w}(경기 ${g[0]})`, say }; }
    const R = meFix(r), c = (g[0] || '').length > 2 ? g[0].replace(/[시군구]$/, '') : g[0] || '';
    return { key: R, near: c, label: sgg ? `${R} ${g[0]}` : `${w}(${[R, g[0]].filter(Boolean).join(' ')})`, wide: R, only: sgg, say };
  }
  return sd ? { key: sd, label: sd, say: sd } : null;
}
const zoneOf = u => Object.keys(MEZONE).find(z => MEZONE[z].split(' ').includes(u)) || '';
const isNear = (o, a) => a.key.startsWith('서울') ? meGu(o.c, o.v) === a.near : (o.c + ' ' + (o.v || '')).includes(a.near);

function when(t, K) {
  if (/오늘|지금/.test(t)) return { d: [K.T], label: '오늘' };
  if (/내일/.test(t)) return { d: [addD(K.T, 1)], label: '내일' };
  if (/토요일/.test(t)) return { d: [K.sat], label: '토요일' };
  if (/일요일/.test(t)) return { d: [K.sun], label: '일요일' };
  if (/주말/.test(t)) return { d: [K.sat, K.sun].filter(d => d >= K.T), label: '이번 주말' };
  return null;
}
function openOn(o, d, K) {
  if ((o.sd && o.sd > d) || (o.ed && o.ed < d)) return false;
  if (!o.dy || !K.same || d < K.mon || d > K.sun) return true;
  const v = o.dy[Math.round((Date.parse(d) - Date.parse(K.mon)) / 864e5)];
  return !!v && !/^휴/.test(v);
}
/* '5세', '만 4살', '30개월'을 작은 우주의 나이 묶음으로 바꾼다 */
function ageOf(t) {
  let m = t.match(/(\d+)\s*개월/), y = m ? +m[1] / 12 : null;
  if (y == null && (m = t.match(/(\d+)\s*(세|살)/))) y = +m[1];
  if (y != null) return [y < 5 ? 'a0' : y < 8 ? 'a1' : y < 14 ? 'a2' : 'a3', m[0]];
  if (/아기|영아|영유아|돌쟁이/.test(t)) return ['a0', '영유아'];
  if (/유치원|유아|어린이집/.test(t)) return ['a1', '유치원생'];
  if (/초등/.test(t)) return ['a2', '초등학생'];
  if (/중학|중등/.test(t)) return ['a3', '중학생'];
  return null;
}
const kidOk = a => { if (/전체/.test(a || '')) return true; let m = (a || '').match(/(\d+)\s*개월/); if (m) return +m[1] <= 60; m = (a || '').match(/(\d+)\s*세/); return m ? +m[1] <= 5 : false; };

/* 바로가기 단추. [보이는 말, 보낼 말]이거나 둘이 같으면 글자 하나 */
const msg = (label, messageText = label) => ({ label, action: 'message', messageText });
const qr = L => L.filter(Boolean).slice(0, 10).map(x => Array.isArray(x) ? msg(...x) : msg(x));
const HOME = ['🏠 처음으로', '처음으로'], FAQ = ['❓ 자주 묻는 질문', '자주 묻는 질문'];
const TUNE = ['✨ 맞춤 추천 받기', '맞춤 설정'], MINE = ['⚙️ 내 정보', '내 정보'];
const reply = (outputs, q) => ({ version: '2.0', template: { outputs, quickReplies: qr(q) } });
const say = (text, q) => reply([{ simpleText: { text } }], q);
/* 언론 기사로는 보내지 않는다(12-24 사용자). 자료에 기사 주소가 남아 있으면 공식 안내 대신 지도를 연다. */
const PRESS = /news|ilbo|(^|\.)seoul\.co\.kr$|(^|\.)(sijung|headlinejeju|webeconomy|thepublic|ccdn|kinn|dtoday|andongdaily|viva100|heraldcorp|heraldk|ggnews1|sedaily|hidomin|sidae|kbmaeil|imaeil|joongdo|sentv|khan|jejumaeil|geconomy|ulsanpress|mtn|mk|hankyung|donga|chosun|joins|hani|ohmynews|yna|kbs|imbc|ytn)\.(co\.kr|com|net|kr)$/;
const official = u => { try { const h = new URL(u).hostname; return /^https?:/.test(u) && h.includes('.') && (/\.(go|or)\.kr$/.test(h) || !PRESS.test(h)); } catch (_) { return false; } };
const guide = (label, u, place, home) => official(u) ? link(label, u) : place ? link('지도에서 보기', 'https://map.naver.com/p/search/' + encodeURIComponent(place)) : link('홈페이지에서 보기', home);
const link = (label, webLinkUrl) => ({ label, action: 'webLink', webLinkUrl });
const abs = (site, u) => /^https?:/.test(u) ? u : site + '/' + String(u).replace(/^\//, '').split('/').map(encodeURIComponent).join('/');
/* 카드 묶음 안의 그림은 비율이 모두 같아야 한다. 정사각 틀에 포스터 전체가 보이게 둔다. */
const thumb = (site, u) => ({ imageUrl: u ? abs(site, u) : site + '/og.png', fixedRatio: true });
const cards = items => items.length === 1 ? { basicCard: items[0] } : { carousel: { type: 'basicCard', items } };

/* 첫 화면. 못 알아들었을 때도 같은 메뉴를 보여 준다. */
function menu(who, text, p) {
  const S = CONF[who];
  return reply([
    { simpleText: { text: text || S.hello } },
    { listCard: { header: { title: S.ask }, items: S.menu.map(([title, description, messageText]) => ({ title, description, action: 'message', messageText })), buttons: [msg('자주 묻는 질문'), link('홈페이지', S.site)] } },
  ], [...S.quick, p && (todo(who, p) ? TUNE : MINE)]);
}
const SUM = { intro: '사진과 함께 보는 소개', '무료는 뭐가 있나요?': '지금 무료로 갈 수 있는 곳', '예매는 어떻게 하나요?': '공식 예매처로 가는 방법', '신청은 어떻게 하나요?': '공식 안내로 가는 방법', '이용료가 있나요?': '홈페이지는 모두 무료', '정보는 믿을 수 있나요?': '어디에서 확인하는지', '몇 살부터 갈 수 있나요?': '나이마다 어울리는 곳' };
function faq(who) {
  const F = CONF[who].faq;
  return reply([{ listCard: { header: { title: '무엇이 궁금하세요?' }, items: F.slice(0, 5).map(([title, , , , img]) => ({ title, description: SUM[title] || SUM.intro, imageUrl: `${CONF[who].site}/chat/${(img || 'free.png').replace('hello.jpg', 'intro.png').replace('.png', '-s.png')}`, action: 'message', messageText: title })) } }], [...F.slice(5).map(x => x[0]), HOME]);
}
function faqAnswer(who, t) {
  const S = CONF[who], f = S.faq.find(([q, re]) => re && (q === t || re.test(t)));
  if (!f) return null;
  /* 단추는 [이름, 홈페이지 주소] 또는 [이름, '', 보낼 말]. 그림은 두 사이트의 chat/ 폴더에 있고 art.mjs로 만든다. */
  const btn = f[3].map(([a, u, m]) => u ? link(a, S.site + u) : msg(a, m)), intro = f[4] === 'hello.jpg';
  return reply([
    { basicCard: { title: f[5] || f[0], description: f[2], thumbnail: { imageUrl: `${S.site}/chat/${f[4]}` }, buttons: btn } },
    ...(intro ? [{ simpleText: { text: S.more } }, { carousel: { type: 'basicCard', items: S.show.map(([title, description, ph, label, m]) => ({ title, description, thumbnail: { imageUrl: abs(S.site, ph) }, buttons: [msg(label, m)] })) } }] : []),
  ], [...S.faq.filter(x => x !== f).slice(0, 5).map(x => x[0]), HOME]);
}

async function news(who) {
  const S = CONF[who], F = (await get(S.site + '/data/feed.json')).items.slice(0, PER);
  if (!F.length) return menu(who, '새 기사를 준비하고 있어요.\n먼저 이번 주 갈 곳을 찾아보세요.');
  return reply([
    { simpleText: { text: '새로 올라온 기사예요 📰' } },
    cards(F.map(a => { const u = `${S.site}/news/${encodeURIComponent(a.no + '-' + a.aid)}.html`; return { title: cut(plain(a.t).replace(/^\s*\[임시\]\s*/, ''), 50), description: cut(plain(a.d), 60), thumbnail: thumb(S.site, a.img), buttons: [link('기사 읽기', u)] }; })),
  ], [S.menu.find(m => m[2] !== '새 소식').slice(0, 1).concat(S.menu[0][2]), ['📍 동네에서 찾기', '지역 고르기'], ['🎈 이번 주말', '이번 주말'], FAQ, HOME]);
}

/* 지역 고르기. 앞에서 고른 조건(rest)은 단추에 그대로 이어 붙인다. */
function pick(t, rest, pool) {
  /* 누르면 빈 답이 나올 지역은 단추에서 뺀다 */
  const B = (l, v = l) => pool.some(o => meRegOk(v.replace(' ', ':'), o.r, o.c, o.v)) && [l, [v, rest].filter(Boolean).join(' ')], more = v => [v, rest, '지역 고르기'].filter(Boolean).join(' ');
  if (/서울/.test(t)) return say('서울 어디로 찾아볼까요? 🏙️\n\n· 강북권: 종로, 중구, 용산, 성북 등\n· 강서권: 마포, 서대문, 영등포, 강서 등\n· 강남권: 강남, 서초, 동작, 관악\n· 강동권: 송파, 강동\n\n' + eg() + ' 동네 이름을 적어도 돼요.',
    [...['강북', '강서', '강남', '강동'].map(z => B(z + '권', '서울 ' + z)), B('서울 전체', '서울'), ['다른 지역', more('')], HOME]);
  if (/경기/.test(t)) return say('경기 어디로 찾아볼까요? 🚌\n\n다른 도시는 이름을 적어 주세요.', [...['수원', '고양', '용인', '성남', '화성', '부천', '안산'].map(c => B(c, '경기 ' + c)), B('경기 전체', '경기'), HOME]);
  if (/그 밖/.test(t)) return say('어느 지역으로 찾아볼까요? 🚄', [...['울산', '세종', '강원', '충북', '충남', '전북', '경북', '경남'].map(r => B(r)), ['앞으로', more('')], HOME]);
  return say('어디로 찾아볼까요? 🗺️\n\n' + eg() + ' 동네 이름을 적어도 돼요.', [B('서울') && ['서울', more('서울')], B('경기') && ['경기', more('경기')], ...['인천', '부산', '대구', '대전', '광주·전남', '제주'].map(r => B(r)), ['그 밖의 지역', more('그 밖의')], ['전국', ['전국', rest].filter(Boolean).join(' ')]]);
}

async function places(t, a, kind, p) {
  const S = CONF.su, T = today(), all = (await get(S.site + '/data/places.json')).items.filter(p => p.k === kind && !(p.ed && p.ed < T));
  const go = [[a ? '📍 지역 바꾸기' : '📍 지역 고르기', kind + ' 지역 고르기']], other = KIND.map(k => k[1]).filter(k => k !== kind && ['겨울 놀이터', '쇼핑몰·백화점', '어린이 문화센터', '과학관·박물관', '도서관'].includes(k));
  let L = all.filter(p => !a || meRegOk(a.key, meFix(p.r), p.c, p.n)), head = `${a ? a.label + ' ' : ''}${kind}`;
  if (!L.length && a) { const R = a.key.split(':')[0]; L = all.filter(p => meFix(p.r) === R); if (L.length) head = `${a.label}에는 아직 없어서 ${R}까지 넓혔어요.\n${R} ${kind}`; }
  if (!L.length) return say(`${a ? a.label + '에서는 ' : ''}${eul(kind)} 아직 못 찾았어요.\n다른 지역도 찾아보세요.`, [...go, ...other, HOME]);
  if (a && a.near) L.sort((x, y) => isNear({ c: y.c, v: y.n }, a) - isNear({ c: x.c, v: x.n }, a));
  const n = page(t, L), top = L.slice(n * PER, n * PER + PER);
  return reply([
    { simpleText: { text: n ? span(n, L.length, '곳') : `${head} ${L.length}곳이에요 ${ICON[kind] || '🎈'}` } },
    cards(top.map(p => ({ title: cut(p.n, 50), description: `📍 ${cut(p.c || p.r, 24)}\n${cut(p.d, 40)}`, thumbnail: thumb(S.site, p.f), buttons: [guide('안내 보기', p.u, plain(p.n), S.site)] }))),
  ], [L.length > (n + 1) * PER && ['➕ 더 보기', `${a ? a.say + ' ' : p && p.area ? '전국 ' : ''}${kind} 더 보기 ${n + 2}`], ...go, ...other.map(tag), HOME]);
}
const eul = w => w + ((w.charCodeAt(w.length - 1) - 0xAC00) % 28 ? '을' : '를');
/* '더 보기 2'라고 보내면 두 번째 묶음을 보여 준다. 넘치면 처음으로 돌아간다. */
const span = (n, all, unit) => `${all}${unit} 가운데 ${n * PER + 1 === all ? all : `${n * PER + 1}~${Math.min(all, n * PER + PER)}`}번째예요.`;
const page = (t, L) => { const n = +((t.match(/더 ?보기 ?(\d+)/) || [])[1] || 1) - 1; return n > 0 && n * PER < L.length ? n : 0; };

/* 보낸 말에서 조건을 뽑는다. s는 단추에 다시 실어 보낼 말이다. */
function conds(who, t, K) {
  const C = [], add = (k, s, f, extra) => C.push({ k, s, f, ...extra });
  const w = when(t, K), g = (GENRE[who].find(([re]) => re.test(t)) || [])[1], age = who === 'su' ? ageOf(t) : null;
  if (age) add('age', age[1], o => (o.ages || []).includes(age[0]), { v: age[0] });
  if (w) add('w', w.label, o => w.d.some(d => openOn(o, d, K)), { d: w.d[0] });
  if (who === 'ci' && /아이|어린이|가족|키즈|아기/.test(t)) add('kid', '아이와', o => kidOk(o.a));
  if (/무료|공짜|돈 안/.test(t)) add('free', '무료', o => o.free);
  if (/마지막|끝나는/.test(t)) add('last', '이번 주가 마지막', o => o.ed >= K.T && o.ed <= K.sun && o.sd < K.mon);
  if (who === 'su' && /신청|접수|모집/.test(t)) add('apply', '신청 받는 곳', o => o.kind === '참여·모집');
  if (g) add('g', who === 'ci' && g.length === 3 ? '공연' : g.includes('행사') || g.includes('축제·행사') ? '축제·행사' : g[0], o => g.includes(o.g), { g });
  return C;
}

async function answer(who, text, start, p, lead) {
  const S = CONF[who], t = text.replace(/\s+/g, ' ').trim().slice(0, 100);
  if (start || !t || /^(🏠 ?)?(처음|시작|안녕|하이|헬로|도움말|홈$|웰컴)/.test(t)) return menu(who, '', p);
  if (/^메뉴/.test(t)) return menu(who, p && p.nick && p.nick !== '-' ? `${nm(p)}${S.ask} ${S.icon}` : '', p);
  if (/자주 ?묻는|FAQ|질문/i.test(t)) return faq(who);
  const f = faqAnswer(who, t);
  if (f) return f;
  if (/소식|기사|뉴스/.test(t)) return news(who);
  if (who === 'su' && /나이로 ?찾기|나이 ?고르기/.test(t)) return say('아이가 몇 살인가요? 🎂\n\n"5세"나 "30개월"처럼 적어도 돼요.', [['0~4세', '영유아 이번 주말'], ['5~7세', '유치원생 이번 주말'], ['초등학생', '초등학생 이번 주말'], ['중학생', '중학생 이번 주말'], HOME]);
  const K = await week(S.site), kind = who === 'su' && (KIND.find(([re]) => re.test(t)) || [])[1];
  let C = conds(who, t, K);
  /* 알려 준 정보로 빈 조건을 채운다. '전국'이나 '모든 나이'라고 하면 채우지 않는다. */
  const wide = /전국/.test(t), anyAge = /모든 ?나이/.test(t), mine = p && /맞춤 ?추천/.test(t), like = p && p.likes && p.likes !== '-' ? liked(who, p.likes) : null;
  const myAge = who === 'su' && p && p.age && !anyAge && !kind && !C.some(c => c.k === 'age') && ageOf(p.age);
  if (mine) C.unshift({ k: 'mine', s: '맞춤 추천', f: o => !like || like.includes(o.g) });
  const words = (X, but) => X.filter(c => c !== but).map(c => c.s).join(' ');
  let P = {}, H = new Map();
  try { P = await get(S.site + '/data/photos.json'); } catch (_) {}
  if (who === 'ci') try { (await get(S.site + '/data/hot.json')).items.forEach((x, i) => H.set(x.id, i)); } catch (_) {}
  const now = K.L.filter(o => (!o.ed || o.ed >= K.T) && (!o.sd || o.sd <= K.sun));
  if (!mine && /화제|추천|인기|유명|핫한/.test(t)) {
    if (H.size) C.push({ k: 'hot', s: '화제작', f: o => H.has(o.id) });
    else if (!C.length) C = conds(who, '이번 주말', K);
  }
  if (wide && !C.length) C = conds(who, '이번 주말', K);
  if (/지역 ?고르기|동네 ?찾기/.test(t)) return pick(t, kind || words(C), kind ? (await get(S.site + '/data/places.json')).items.filter(p => p.k === kind && !(p.ed && p.ed < K.T)).map(p => ({ r: meFix(p.r), c: p.c, v: p.n })) : now.filter(o => C.every(c => c.f(o))));
  let a = await area(t.replace(/더 ?보기 ?\d*/, ''), S.site), home = null;
  if (!a && !wide && p && p.area && p.area !== '-' && (kind || C.length)) a = home = await area(p.area, S.site);
  if (kind) return places(t, a, kind, p);
  if (myAge && (a || C.length)) C.push({ k: 'age', s: myAge[1], f: o => (o.ages || []).includes(myAge[0]), v: myAge[0] });
  /* 조건이 없으면 작품이나 공연장 이름으로 찾아본다 */
  let name = '';
  if (!a && !C.length) {
    const q = t.replace(/더 ?보기 ?\d*/, '').trim(), W = q.toLowerCase().split(' ').filter(w => w.length > 1), hit = o => { const x = (o.n + ' ' + (o.v || '')).toLowerCase(); return W.every(w => x.includes(w)); };
    if (W.length && now.some(hit)) { name = q; C = [{ k: 'name', s: q, f: hit }]; }
    else if (p && p.fresh) return ask(who, p);
    else return menu(who, `그 말은 아직 이해하지 못해요 😅\n${who === 'su' ? `"${spots(1)[0]} 5세"처럼 동네와 나이를 보내 주세요.` : `${eg()} 동네 이름이나 작품 제목을 보내 주세요.`}`, p);
  }

  const inA = o => !a || meRegOk(a.key, o.r, o.c, o.v), run = X => now.filter(o => X.every(c => c.f(o)) && inA(o));
  /* 홍대처럼 좁은 곳이나 맞춤 추천은, 다섯 개가 안 되면 도시 전체로 넓히고 가까운 곳을 앞에 둔다 */
  const zone = a && a.key.includes(':') ? a.key : '';
  if (zone && (a.spot || mine) && run(C).length < PER) { const [city, part] = zone.split(':'); a = { ...a, near: a.near || part, key: city, wide: city, only: false }; }
  let L = run(C), note = '';
  /* 우리 동네에 없으면 묻지 않고 조금씩 넓혀서 찾는다 */
  if (home && L.length < (C.some(c => c.k === 'hot') ? 3 : 1)) {
    const big = home.key.split(':')[0];
    if (home.key !== big) { a = { key: big, label: big, say: big }; L = run(C); }
    if (L.length < 3) { a = null; L = run(C); }
    if (L.length) note = `${home.label} 근처에는 아직 적어서 ${home.key === big || !a ? '전국으로' : `${big}까지`} 넓혔어요.`;
  }
  if (mine && !L.length) { C = C.filter(c => c.k !== 'mine' && c.k !== 'age'); if (!C.length) C = conds(who, '이번 주말', K); L = run(C); note = '고른 관심사에 맞는 곳이 아직 없어서, 이번 주 전체에서 모았어요.'; }
  const A = (a ? a.say + ' ' : p && p.area ? '전국 ' : '') + (anyAge ? '모든 나이 ' : '');
  let place = a ? a.label + (a.spot ? ' 근처' : '') : '';
  if (!L.length) {
    let drop = C.map(c => [c, run(C.filter(x => x !== c)).length]).filter(x => x[1]).map(([c]) => [`'${c.s}' 빼고 보기`, (A + words(C, c)).trim() || '이번 주말']);
    if (!drop.length && C.length > 1) drop = C.filter(c => run([c]).length).map(c => [`${c.s}만 보기`, A + c.s]);
    if (!drop.length && a && run([]).length) drop = [[`${a.label} 전체`, a.say]];
    return say(`'${[place, ...C.map(c => c.s)].filter(Boolean).join(', ')}'에 맞는 곳을 아직 못 찾았어요.\n${drop.length ? '조건을 하나 빼면 볼 수 있어요.' : '다른 지역도 찾아보세요.'}`, [...drop, a && ['📍 지역 바꾸기', `${words(C)} 지역 고르기`.trim()], HOME]);
  }
  if (a && a.near) { const N = L.filter(o => isNear(o, a)); if (a.only && N.length >= 3) L = N; else { place = a.wide; if (a.wide !== a.label) note = note || (N.length ? `${a.label}에서 가까운 순서로 보여 드려요.` : `${a.label}${a.spot ? ' 근처' : ''}에는 아직 없어서 ${a.wide}까지 넓혔어요.`); } }

  const ph = o => (P[o.id] || [])[0], score = o => (a && a.near && isNear(o, a) ? 40 : 0) + (zone && meRegOk(zone, o.r, o.c, o.v) ? 15 : 0) + (H.has(o.id) ? 20 - H.get(o.id) / 9 : 0) + (like && like.includes(o.g) ? 12 : 0) + (ph(o) ? 6 : o.img ? 5 : -30) + (o.u ? 1 : 0) + (o.ed && o.ed <= K.sun ? 1 : 0);
  /* 같은 곳의 행사만 줄지어 나오지 않게 한 장소에 두 개까지 앞에 둔다 */
  const cnt = {}, sorted = L.map(o => [score(o), o]).sort((x, y) => y[0] - x[0]).map(x => x[1]), front = [], back = [];
  for (const o of sorted) ((cnt[o.v] = (cnt[o.v] || 0) + 1) <= 2 ? front : back).push(o);
  const n = page(t, L), top = [...front, ...back].slice(n * PER, n * PER + PER), left = L.length > (n + 1) * PER;

  const q = new URLSearchParams(), by = k => C.find(c => c.k === k), c = ['free', 'last', 'kid', 'apply'].filter(by);
  if (a) q.set(who === 'ci' ? 'r' : 'reg', a.key);
  if (c.length) q.set('c', c.join(','));
  if (by('g') && by('g').s !== '공연' || who === 'su' && by('g')) q.set('g', by('g').s);
  if (who === 'ci' && by('w')) q.set('d', by('w').s === '오늘' ? 'today' : by('w').s === '이번 주말' ? 'we' : String((new Date(by('w').d + 'T00:00:00Z').getUTCDay() + 6) % 7));
  if (by('age')) q.set('age', by('age').v);
  const all = S.site + '/#all' + (String(q) ? '?' + q : '');
  const date = o => o.sd === o.ed ? md(o.sd) : o.sd && o.sd > K.T ? `${md(o.sd)}~${md(o.ed)}` : o.ed ? md(o.ed) + '까지' : '';
  const price = o => o.free ? '무료' : o.pm > 0 ? o.pm.toLocaleString('ko-KR') + '원부터' : /확인/.test(o.p || '') ? '' : cut(o.p, 14);

  /* 눌러도 빈 답이 나오지 않게, 결과가 있는 조건만 단추로 권한다 */
  const base = `${A}${words(C)}`.trim(), can = (label, s = label) => { const [x] = conds(who, s, K); return x && !by(x.k) && !name && L.some(x.f) && !L.every(x.f) ? [label, `${base} ${s}`] : null; };
  const narrow = who === 'ci' ? [can('이번 주말만', '이번 주말'), can('오늘만', '오늘'), can('무료만', '무료'), can('전시만', '전시'), can('공연만', '공연'), can('아이와 함께', '아이와')]
    : [can('이번 주말만', '이번 주말'), can('무료만', '무료'), can('0~4세', '영유아'), can('5~7세', '유치원생'), can('초등학생'), can('신청 받는 곳'), myAge && ['모든 나이 보기', `${a ? a.say + ' ' : p.area ? '전국 ' : ''}모든 나이 ${words(C, by('age'))}`.trim()]];
  const zoom = a && !a.near && (a.key === '서울' || a.key === '경기') ? [`📍 ${a.key} 안에서 고르기`, [a.key, words(C), '지역 고르기'].filter(Boolean).join(' ')] : [a ? '📍 지역 바꾸기' : '📍 동네 고르기', `${name ? '' : words(C)} 지역 고르기`.trim()];
  /* 찾은 조건을 한 문장으로 읽어 준다: "홍대 근처에서 이번 주말에 무료로 볼 수 있는 전시 5편이에요 🖼️" */
  const like1 = mine && by('mine') && like ? both(p.likes.split(',')) : '';
  const at = by('w') && (/오늘|내일/.test(by('w').s) ? by('w').s : by('w').s + '에'), what = like1 || by('hot') && '화제작' || by('g') && by('g').s || S.thing;
  const found = name ? `'${cut(name, 20)}' 검색 결과는 ` : [place && place + '에서', at, by('last') && '이번 주에 끝나는', by('age') && wa(by('age').s + (/생$/.test(by('age').s) ? '' : ' 아이')), by('kid') && '아이와', by('free') && '무료로', by('apply') ? '신청할 수 있는' : !(by('last') && !by('free') && !by('kid') && !by('age')) && S.go, what].filter(Boolean).join(' ') + ' ';
  const mark = by('hot') ? '🔥' : ICON[by('g') && by('g').s] || (by('free') ? '🎁' : by('apply') ? '✏️' : name ? '🔎' : S.icon);
  const card = o => { return { title: cut(o.n, 50), description: [`${o.ed && o.ed <= K.sun && o.sd < o.ed ? '⏰' : '🗓️'} ${[date(o), price(o)].filter(Boolean).join(' · ')}`, `📍 ${cut((o.v || o.c).replace(/\s*\(.*/, '') || o.v, 24)}`].join('\n'), thumbnail: thumb(S.site, ph(o) ? ph(o).f : o.img), buttons: [guide('예매·안내 보기', o.u, (o.v || '').replace(/\s*[(\[].*/, ''), all)] }; };
  if (mine && by('mine')) {
    const hi = lead || nm(p) + some(S.mine, 1)[0];
    return reply([{ simpleText: { text: (n ? [span(n, L.length, S.unit)] : [hi, '', note, `${found}${L.length}${S.unit}이에요.`]).filter((x, i) => x || i === 1).join('\n') } }, cards(top.map(card))],
      [left && ['➕ 더 보기', `${base} 더 보기 ${n + 2}`], ...narrow.filter(Boolean).slice(0, 3), who === 'ci' ? ['🔥 요즘 화제작', '요즘 화제작'] : tag('겨울 놀이터'), ['📰 새 소식', '새 소식'], ['📋 전체 메뉴', '메뉴'], MINE]);
  }
  const count = n ? span(n, L.length, S.unit) : `${found}${L.length}${S.unit}이에요 ${mark}`;
  return reply([
    { simpleText: { text: [!n && note, count].filter(Boolean).join('\n') } },
    cards(top.map(card)),
    ...(left && !name && !by('hot') ? [{ textCard: { description: '홈페이지에서 한눈에 볼 수 있어요 👀', buttons: [link(`${L.length}${S.unit} 모두 보기`, all)] } }] : []),
  ], [left && ['➕ 더 보기', `${base} 더 보기 ${n + 2}`], p && todo(who, p) && TUNE, ...narrow.filter(Boolean).slice(0, 6), zoom, HOME]);
}

/* ── 맞춤 대화: 닉네임 → 사는 곳 → (아이 나이) → 관심사를 묻고 그대로 추천으로 이어 간다 ── */
const nm = p => p && p.nick && p.nick !== '-' ? p.nick + '님, ' : '';
const todo = (who, p) => CONF[who].steps.some(k => k !== 'nick' && p[COL[k]] == null);
const COL = { nick: 'nick', area: 'area', age: 'age', like: 'likes' };
const liked = (who, L) => L.split(',').flatMap(x => (GENRE[who].find(([re]) => re.test(x)) || [, []])[1]);
const SKIP = ['건너뛰기', '건너뛸게요'];

let ready;
async function load(env, who, id) {
  if (!env || !env.DB || !id) return null;
  const db = env.DB, k = who + ':' + id;
  try {
    await (ready = ready || db.prepare('CREATE TABLE IF NOT EXISTS friend (k TEXT PRIMARY KEY, nick TEXT, area TEXT, age TEXT, likes TEXT, step TEXT, at TEXT)').run().catch(e => { ready = null; throw e; }));
    const row = await db.prepare('SELECT * FROM friend WHERE k = ?').bind(k).first();
    const p = row ? { ...row } : { k, nick: null, area: null, age: null, likes: null, step: null, at: null, fresh: true };
    p.save = async () => {
      p.at = today();
      await db.prepare('INSERT OR REPLACE INTO friend (k, nick, area, age, likes, step, at) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(k, p.nick, p.area, p.age, p.likes, p.step, p.at).run();
      /* 1년 동안 쓰지 않은 정보는 새 사람이 올 때 함께 지운다 */
      if (p.fresh) { p.fresh = false; await db.prepare('DELETE FROM friend WHERE at < ?').bind(addD(p.at, -365)).run(); }
    };
    p.drop = () => db.prepare('DELETE FROM friend WHERE k = ?').bind(k).run();
    return p;
  } catch (e) { console.error(e); return null; }
}

/* 지금 차례의 질문. 차례가 정해지지 않았으면 아직 답하지 않은 것부터 묻는다. */
async function ask(who, p, lead) {
  const S = CONF[who], k = (p.step || '').replace(/\W/g, '') || S.steps.find(x => p[COL[x]] == null) || 'nick';
  if (!p.step || p.step === 'no') p.step = k;
  await p.save();
  const L = (l, ...x) => (l ? [l, '', ...x] : x).join('\n');
  if (k === 'nick') return reply([{ textCard: { description: (lead || S.first) + (lead ? '' : `\n\n🔒 닉네임, 지역, ${who === 'su' ? '아이 나이, ' : ''}관심사는 추천할 때만 써요. "내 정보 지우기"라고 보내면 바로 지워요.`), buttons: [link('개인정보 안내', S.site + '/pages/privacy.html')] } }], [['🎲 별명 지어 주세요', '별명 지어 주세요'], p.step === 'nick!' ? SKIP : ['👀 그냥 둘러보기', '그냥 둘러볼게요']]);
  if (k === 'area') return say(L(lead, '어디에 사세요? 📍', '가까운 곳부터 보여 드려요.', '', `${eg()} 동네 이름을 적어도 돼요.`), [...spots(6), ['서울 다른 곳', '서울 지역 고르기'], ['경기', '경기 지역 고르기'], ['그 밖의 지역', '지역 고르기'], SKIP]);
  if (k === 'age') return say(L(lead, '아이가 몇 살인가요? 🎂', '', '"5세"나 "30개월"처럼 적어도 돼요.'), [['0~4세', '영유아'], ['5~7세', '유치원생'], '초등학생', '중학생', SKIP]);
  return say(L(lead, `${/!/.test(p.step) ? '' : '마지막 질문이에요.\n'}어떤 걸 좋아하세요? 💛`, '', `"${S.likes[0]}, ${S.likes[1]}"처럼 여러 개를 적어도 돼요.`), [...S.likes.map(tag), '다 좋아요']);
}

/* 질문에 대한 답을 받는다. 답으로 볼 수 없으면 null을 돌려주고, 보통 대화로 넘어간다. */
async function take(who, t, p) {
  const S = CONF[who], once = /!$/.test(p.step), k = p.step.replace(/\W/g, ''), skip = /건너뛰|건너뛸|패스|비밀|안 ?알려|모르겠/.test(t);
  let lead = '';
  if (k === 'nick') {
    if (/지어 ?(줘|주세요)/.test(t)) p.nick = some(S.nicks.filter(x => x !== p.nick), 1)[0];
    else if (skip) p.nick = '-';
    else {
      const f = /[?？]|나요$|까요$/.test(t) && faqAnswer(who, t);
      if (f) return f;
      if (await area(t, S.site) && conds(who, t, await week(S.site)).length) return null;
      const pre = /^((제|내|저의|나의)? ?(닉네임|이름|별명)(은|는)? ?|(저는|나는|전|난) )/;
      const w = t.replace(pre, '').replace(pre.test(t) ? /야$/ : /$^/, '').replace(/(이?라고 ?(해|불러|부르|합|하).*|입니다|이에요|이예요|예요|이야)[.!~]*$/, '').replace(/[^\p{L}\p{N}\p{Extended_Pictographic} _-]/gu, '').replace(/\s+/g, ' ').trim().replace(/(.)님$/, '$1');
      if (!w || [...w].length > 12 || /[?？]/.test(t)) return ask(who, p, '어떻게 불러 드릴까요? 😊\n닉네임을 12자 안으로 적어 주세요.');
      p.nick = w;
    }
    lead = p.nick === '-' ? '좋아요, 바로 시작할게요.' : once ? `앞으로 ${p.nick}님이라고 부를게요 👋` : `${nm(p)}반가워요 👋`;
  } else if (k === 'area') {
    if (/지역 ?고르기/.test(t)) return pick(t, '', (await week(S.site)).L);
    const a = skip || /전국/.test(t) ? null : await area(t, S.site);
    if (!a && !skip && !/전국/.test(t)) return ask(who, p, '그 동네는 아직 몰라요. 시나 구 이름으로 적어 주세요.');
    p.area = a ? a.say : '-';
    lead = a ? `${a.label} 근처로 찾아볼게요.` : '전국에서 찾아볼게요.';
  } else if (k === 'age') {
    const a = ageOf(t);
    if (!a && !skip) return ask(who, p, '나이를 숫자로 적어 주세요.');
    p.age = a ? a[1] : '-';
    lead = a ? `${a[1]}에 맞춰 찾아볼게요.` : '모든 나이에서 찾아볼게요.';
  } else {
    let L = S.likes.filter(x => GENRE[who].find(([re]) => re.test(x))[0].test(t));
    if (!L.length && who === 'ci' && /공연/.test(t)) L = S.likes.slice(1, 4);
    if (!L.length && !skip && !/다 ?좋|전부|모두|상관/.test(t)) return ask(who, p, '아래에서 골라 주세요.');
    p.likes = L.length ? L.join(',') : '-';
    lead = once ? '관심사를 바꿨어요 💛' : `${p.nick && p.nick !== '-' ? `다 됐어요, ${p.nick}님` : '다 됐어요'} 🎉`;
  }
  const next = once ? null : S.steps.slice(S.steps.indexOf(k) + 1).find(x => p[COL[x]] == null);
  p.step = next || null;
  await p.save();
  return next ? ask(who, p, lead) : foryou(who, p, lead);
}
/* 아는 것으로 고른 추천. 지역도 관심사도 모르면 메뉴를 보여 준다. */
function foryou(who, p, lead) {
  const know = ['area', 'age', 'likes'].some(k => p[k] && p[k] !== '-');
  return know ? answer(who, '맞춤 추천', false, p, lead) : menu(who, lead || `${nm(p)}${CONF[who].ask} ${CONF[who].icon}`, p);
}
function info(who, p) {
  const S = CONF[who], v = x => x && x !== '-' ? x.split(',').join(', ') : '아직 없어요';
  return reply([{ textCard: { title: nm(p) ? `${p.nick}님 정보예요` : '알려 주신 정보예요', description: [`😊 닉네임: ${v(p.nick)}`, `📍 사는 곳: ${v(p.area)}`, who === 'su' && `🎂 아이 나이: ${v(p.age)}`, `💛 관심사: ${v(p.likes)}`].filter(Boolean).join('\n') + '\n\n추천할 때만 쓰고, 1년 동안 안 쓰면 지워요.', buttons: [msg('맞춤 추천 보기', '맞춤 추천')] } }],
    ['닉네임 바꾸기', '사는 곳 바꾸기', who === 'su' && '아이 나이 바꾸기', '관심사 바꾸기', '내 정보 지우기', HOME]);
}

/* 대화의 입구. p가 없으면(DB 없음) 기억하지 않는 예전 방식으로 답한다. */
async function talk(who, text, start, p) {
  const S = CONF[who], t = text.replace(/\s+/g, ' ').trim().slice(0, 100);
  if (!p) return answer(who, t, start);
  if (/내 ?정보 ?(를 ?)?(지우|지워|삭제)/.test(t)) { await p.drop(); return say('정보를 모두 지웠어요 🧹\n맞춤 추천은 언제든 다시 받을 수 있어요.', [TUNE, ['📋 메뉴 보기', '메뉴']]); }
  if (/^(⚙️ ?)?내 ?정보( ?(보기|바꾸기))?$/.test(t)) return p.fresh ? ask(who, p) : info(who, p);
  const ed = t.match(/^(닉네임|이름|별명|사는 ?곳|지역|아이 ?나이|관심사) ?(바꾸기|바꿀래|변경)/);
  if (ed) { const k = /사는|지역/.test(ed[1]) ? 'area' : /나이/.test(ed[1]) ? 'age' : /관심/.test(ed[1]) ? 'like' : 'nick'; if (S.steps.includes(k)) { p.step = k + '!'; return ask(who, p, k === 'nick' ? '새 닉네임을 적어 주세요 😊' : ''); } }
  if (/^(맞춤 ?설정|나에게 ?맞추기)/.test(t)) { p.step = null; return todo(who, p) || !p.nick ? ask(who, p) : info(who, p); }
  if (/^그냥 ?둘러/.test(t)) { p.step = 'no'; await p.save(); return menu(who, '편하게 둘러보세요 👀\n맞춤 추천은 언제든 받을 수 있어요.', p); }
  if (start || !t || /^(🏠 ?)?(처음|시작|안녕|하이|헬로|반가|ㅎㅇ|hi$|hello|도움말|홈$|웰컴)/i.test(t)) {
    if (p.step === 'no') return menu(who, '', p);
    if (/!$/.test(p.step || '')) p.step = null;
    if (p.step || p.fresh || !p.nick) return ask(who, p, p.nick ? `${nm(p)}이어서 물어볼게요.` : '');
    const back = p.at !== today();
    p.step = null; await p.save();
    return foryou(who, p, back && nm(p) ? `${nm(p)}다시 만나서 반가워요 👋` : '');
  }
  if (p.step && p.step !== 'no') {
    const other = [...S.menu.map(x => x[2]), ...S.faq.map(x => x[0]), '메뉴', '새 소식', '자주 묻는 질문', '맞춤 추천', '이번 주말'].filter(x => x !== '지역 고르기' || !/^area/.test(p.step)).includes(t) || /^이번 주말 /.test(t);
    const r = other ? null : await take(who, t, p);
    if (r) return r;
    p.step = null; await p.save();
  }
  if (/^맞춤 ?추천$/.test(t) && !['area', 'age', 'likes'].some(k => p[k] && p[k] !== '-')) return todo(who, p) ? ask(who, p) : foryou(who, p);
  if (!p.fresh && p.at !== today()) await p.save();
  return answer(who, t, false, p);
}

export default {
  async fetch(req, env) {
    const who = new URL(req.url).pathname.split('/')[1];
    if (!CONF[who]) return new Response('주소 끝에 /ci 또는 /su를 붙여 주세요.', { status: 404 });
    if (req.method !== 'POST') return new Response(CONF[who].name + ' 챗봇 서버가 켜져 있습니다.');
    let out;
    try {
      const b = await req.json().catch(() => ({}));
      const u = b.userRequest || {};
      out = await talk(who, String(u.utterance || ''), /웰컴/.test((u.block && u.block.name) || (b.intent && b.intent.name) || ''), await load(env, who, u.user && u.user.id));
    } catch (e) {
      console.error(e);
      out = say(`목록을 불러오지 못했어요.\n잠시 뒤에 다시 보내거나 홈페이지에서 찾아보세요.\n${CONF[who].site}`, [HOME]);
    }
    return Response.json(out);
  },
};
