import type { ExamItem, Level, LessonBlock, LocalizedText } from '@tiengduc/api-contracts';
import type { ItemKey } from '../models/content.js';

export interface GrammarLessonSeed {
  id: string;
  level: Level;
  theme: string;
  title: string;
  estimatedMinutes: number;
  blocks: LessonBlock[];
  keys: Record<string, ItemKey>;
}

const vi = (value: string): LocalizedText => ({ vi: value });

const textBlock = (id: string, body: string): LessonBlock => ({
  id,
  type: 'text',
  body: vi(body),
  format: 'markdown',
});

const tipBlock = (id: string, body: string): LessonBlock => ({
  id,
  type: 'tip',
  body: vi(body),
});

function mcq(id: string, number: number, prompt: string, options: string[]): ExamItem {
  return {
    id,
    type: 'multiple-choice',
    number,
    prompt,
    points: 1,
    options: options.map((option, index) => ({
      id: String.fromCharCode(97 + index),
      label: String.fromCharCode(65 + index),
      text: option,
    })),
  };
}

function fillIn(id: string, number: number, prompt: string, placeholder: string): ExamItem {
  return { id, type: 'fill-in', number, prompt, points: 1, placeholder };
}

const choiceKey = (optionId: string, explanation: string): ItemKey => ({
  answer: { kind: 'choice', optionId },
  explanation: vi(explanation),
});

const textKey = (accepted: string[], explanation: string): ItemKey => ({
  answer: { kind: 'text', accepted },
  explanation: vi(explanation),
});

const AKKUSATIV = `AKKUSATIV LÀ GÌ?

Akkusativ (cách 4) là cách của tân ngữ trực tiếp – người hoặc vật chịu tác động của hành động.
Câu hỏi kiểm tra: Wen? (ai?) / Was? (cái gì?)

Ví dụ:
• Ich sehe den Mann. – Tôi nhìn thấy người đàn ông.
• Sie kauft einen Apfel. – Cô ấy mua một quả táo.
• Wir haben das Buch. – Chúng tôi có cuốn sách.

MẠO TỪ Ở AKKUSATIV

Giống đực (der) – CHỈ giống đực thay đổi:
• der → den      Der Hund ist groß. → Ich sehe den Hund.
• ein → einen    Das ist ein Hund. → Ich sehe einen Hund.
• mein → meinen  Mein Bruder kommt. → Ich sehe meinen Bruder.

Giống cái (die) và giống trung (das) – KHÔNG đổi:
• die Frau → Ich sehe die Frau.
• das Kind → Ich sehe das Kind.
• eine Tasche → Ich kaufe eine Tasche.

ĐẠI TỪ NHÂN XƯNG

Nominativ → Akkusativ
• ich → mich        Kannst du mich verstehen?
• du → dich         Ich sehe dich.
• er → ihn          Ich frage ihn.
• sie → sie         Ich frage sie.
• es → es           Ich brauche es.
• wir → uns         Besuch uns bald!
• ihr → euch        Ich hole euch ab.
• sie/Sie → sie/Sie Ich rufe sie an.

KHI NÀO DÙNG AKKUSATIV?

1) Tân ngữ trực tiếp của động từ:
   lesen, kaufen, sehen, haben, brauchen, suchen, finden, essen, trinken …
   • Ich lese den Text.
   • Wir suchen eine Wohnung.

2) Sau các giới từ: für, ohne, gegen, durch, um, bis, entlang
   • Das Geschenk ist für meinen Vater.
   • Ich komme ohne meinen Bruder.
   • Wir gehen durch den Park.

3) Sau "es gibt" – luôn dùng Akkusativ:
   • Es gibt einen Supermarkt in der Nähe.

LƯU Ý
• Chỉ giống đực thay đổi hình thức mạo từ.
• helfen, danken, gefallen, gehören đi với Dativ, không phải Akkusativ.
• Sau "für" luôn là Akkusativ, kể cả khi danh từ là giống đực: für den Freund.`;

const AKKUSATIV_TIP = `MẸO NHỚ NHANH

• Chỉ "der" đổi thành "den" / "einen" / "meinen". "die" và "das" giữ nguyên.
• Đặt câu hỏi "Wen?" hoặc "Was?" trước tân ngữ:
  Ich sehe ___ Mann. → Wen sehe ich? → den Mann.
• Bẫy thường gặp: "Ich helfe den Mann" ✗ → "Ich helfe dem Mann" ✓ (helfen + Dativ).
• Bẫy thứ hai: "für" luôn + Akkusativ, kể cả giống đực: für den Freund ✓.
• Học theo cặp: der/das → den/das, ein/eine → einen/eine.`;

const MODALVERBEN = `MODALVERBEN LÀ GÌ?

Modalverben (động từ khuyết thiếu) đứng ở vị trí số 2 và đẩy động từ chính về cuối câu dưới dạng nguyên thể (Infinitiv).

Cấu trúc: Subjekt + Modalverb + ... + Infinitiv
• Ich kann heute nicht kommen.
• Wir müssen die Hausaufgaben machen.

CHIA ĐỘNG TỪ (Präsens)

        können   müssen   wollen   dürfen   sollen   mögen
ich     kann     muss     will     darf     soll     mag
du      kannst   musst    willst   darfst   sollst   magst
er/sie  kann     muss     will     darf     soll     mag
wir     können   müssen   wollen   dürfen   sollen   mögen
ihr     könnt    müsst    wollt    dürft    sollt    mögt
sie/Sie können   müssen   wollen   dürfen   sollen   mögen

Lưu ý: ich và er/sie/es KHÔNG có đuôi -t.

Ý NGHĨA
• können  – có thể (khả năng)
• müssen  – phải (bắt buộc)
• wollen  – muốn (ý chí mạnh)
• dürfen  – được phép
• sollen  – nên / được dặn
• mögen   – thích

PHỦ ĐỊNH QUAN TRỌNG
• nicht müssen = không cần phải
  Du musst nicht kommen. – Bạn không cần đến.
• nicht dürfen = không được phép
  Du darfst nicht rauchen. – Bạn không được hút thuốc.

VỊ TRÍ TRONG CÂU
• Câu đơn: Ich muss heute arbeiten.
• Câu hỏi: Kannst du mir helfen?
• Có trạng từ: Ich kann heute leider nicht kommen.
  (động từ chính "kommen" vẫn ở cuối câu)

MÖCHTE
• "möchte" là dạng lịch sự của "mögen", dùng khi gọi món hoặc mua hàng:
  Ich möchte einen Kaffee, bitte.
• Nghĩa: "tôi muốn" – mềm hơn "ich will".`;

const MODALVERBEN_TIP = `MẸO NHỚ

• Modalverb chia như "er/sie/es" không có -t: ich kann, er kann.
• Động từ chính luôn ở CUỐI câu, dạng nguyên thể.
• Phân biệt:
  nicht müssen  = không cần
  nicht dürfen  = không được
• "möchte" dùng rất nhiều khi gọi món/mua hàng: Ich möchte einen Kaffee, bitte.
• Bẫy: "Ich will nicht müssen" nghe lạ – hãy học theo cặp nghĩa thay vì dịch từng từ.`;

const PERFEKT = `PERFEKT – THÌ HOÀN THÀNH

Dùng để kể về việc đã xảy ra trong quá khứ, đặc biệt trong hội thoại.

Cấu trúc: haben/sein (vị trí 2) + Partizip II (cuối câu)
• Ich habe gestern einen Film gesehen.
• Wir sind nach Berlin gefahren.

HABEN HAY SEIN?

sein với:
• động từ di chuyển: gehen, kommen, fahren, fliegen, reisen
• thay đổi trạng thái: aufstehen, einschlafen, aufwachen, sterben
• bleiben, passieren, sein, werden

haben với tất cả các động từ còn lại, đặc biệt động từ có tân ngữ.

So sánh:
• Ich habe das Auto gefahren. (fahren + tân ngữ → haben)
• Ich bin nach Köln gefahren. (không có tân ngữ → sein)

PARTIZIP II – CÁCH TẠO

1) Động từ yếu (quy tắc): ge- + thân + -t
   machen → gemacht, kaufen → gekauft, lernen → gelernt

2) Động từ mạnh (bất quy tắc): ge- + thân thay đổi + -en
   sehen → gesehen, gehen → gegangen, essen → gegessen, trinken → getrunken

3) Động từ tách (trennbar): ge- nằm giữa tiền tố và thân
   aufstehen → aufgestanden, einkaufen → eingekauft

4) Động từ có tiền tố be-, ver-, er-, ge-: KHÔNG có ge-
   bezahlen → bezahlt, verstehen → verstanden, besuchen → besucht

5) Động từ đuôi -ieren: KHÔNG có ge-
   studieren → studiert, telefonieren → telefoniert

VỊ TRÍ
• Partizip II luôn ở cuối câu.
• Trong câu phụ (weil/dass), haben/sein xuống cuối:
  Ich weiß, dass er gestern gekommen ist.`;

const PERFEKT_TIP = `MẸO & LỖI THƯỜNG GẶP

• Di chuyển/thay đổi trạng thái → sein; còn lại → haben.
• Đừng thêm ge- cho be-, ver-, er- và động từ -ieren.
• Partizip II không chia theo ngôi: ich habe gemacht, er hat gemacht.
• Trong câu phụ, haben/sein xuống cuối:
  Ich weiß, dass er gekommen ist. ✓
• Phân biệt Perfekt (hội thoại) và Präteritum (văn viết, kể chuyện).
• Bẫy: "Ich bin das Auto gefahren" ✗ → "Ich habe das Auto gefahren" ✓.`;

const NEBENSAETZE = `MỆNH ĐỀ PHỤ – WEIL, DASS, OB

Trong mệnh đề phụ, động từ chia luôn đứng ở CUỐI câu.

Cấu trúc: Hauptsatz + , + Konjunktion + ... + Verb (Ende)
• Ich bleibe zu Hause, weil ich krank bin.
• Ich glaube, dass er Recht hat.
• Ich weiß nicht, ob sie kommt.

CÁC LIÊN TỪ THƯỜNG GẶP
• weil   – bởi vì (lý do)
• dass   – rằng (nội dung)
• ob     – liệu (câu hỏi gián tiếp yes/no)
• wenn   – khi / nếu (điều kiện, lặp lại)
• als    – khi (một lần trong quá khứ)
• obwohl – mặc dù
• damit  – để (mục đích)

VỊ TRÍ ĐỘNG TỪ

Mệnh đề chính bình thường:
  Ich komme nicht. (kommen ở vị trí 2)

Mệnh đề phụ:
  ..., weil ich keine Zeit habe. (habe ở cuối)

Đảo mệnh đề phụ lên đầu → động từ mệnh đề chính đứng ngay sau dấu phẩy:
  Weil ich keine Zeit habe, komme ich nicht.

WEIL – DENN – DESHALB
• weil + động từ cuối:   Ich bleibe hier, weil es regnet.
• denn + trật tự bình thường: Ich bleibe hier, denn es regnet.
• deshalb + đảo ngữ:     Es regnet, deshalb bleibe ich hier.

OB HAY DASS?
• dass: khẳng định điều gì đó – Ich hoffe, dass du kommst.
• ob: câu hỏi yes/no gián tiếp – Ich frage, ob du kommst.`;

const NEBENSAETZE_TIP = `MẸO NHỚ

• Dấu hiệu: sau weil/dass/ob, động từ chia đi xuống CUỐI.
• Đừng nhầm "denn" (trật tự bình thường) với "weil" (động từ cuối).
• Câu hỏi gián tiếp yes/no → ob; câu khẳng định → dass.
• Khi mệnh đề phụ đứng đầu câu, mệnh đề chính bắt đầu bằng động từ:
  Wenn ich Zeit habe, komme ich. ✓
• Bẫy: "..., weil ich bin krank" ✗ → "..., weil ich krank bin" ✓.`;

const PASSIV = `PASSIV – CÂU BỊ ĐỘNG

Dùng khi hành động hoặc người thực hiện không quan trọng, hoặc muốn nhấn mạnh hành động.

Cấu trúc: werden + Partizip II
• Das Haus wird gebaut. – Ngôi nhà đang được xây.
• Die Briefe werden geschickt. – Những lá thư được gửi.

CÁC THÌ
• Präsens:    Das Auto wird repariert.
• Präteritum: Das Auto wurde repariert.
• Perfekt:    Das Auto ist repariert worden.
• Futur I:    Das Auto wird repariert werden.

TÁC NHÂN (AI LÀM)
• "von + Dativ" cho người:
  Das Buch wurde von Goethe geschrieben.
• "durch + Akkusativ" cho phương tiện/nguyên nhân:
  Das Fenster wurde durch den Sturm zerstört.

MODALVERB + PASSIV
• Das Formular muss ausgefüllt werden.
• Die Rechnung kann morgen bezahlt werden.

AKTIV → PASSIV
Aktiv:  Der Techniker repariert das Auto.
Passiv: Das Auto wird (von dem Techniker) repariert.
→ Tân ngữ Akkusativ của Aktiv trở thành chủ ngữ của Passiv.

PASSIV KHÔNG CÓ CHỦ NGỮ
• Es wird viel gearbeitet. – Người ta làm việc nhiều.
• Hier wird nicht geraucht. – Ở đây không hút thuốc.`;

const PASSIV_TIP = `MẸO NHỚ

• Công thức: werden (chia theo thì) + Partizip II ở cuối.
• Perfekt Passiv dùng "worden", không phải "geworden":
  Das Haus ist gebaut worden. ✓
• Chủ ngữ Passiv không làm hành động – nó chịu hành động.
• Nếu câu Aktiv có tân ngữ Akkusativ, có thể chuyển sang Passiv.
  Không có tân ngữ Akkusativ → không chuyển được, trừ passiv phi nhân xưng:
  Es wird viel gearbeitet.
• Bẫy: "Das Auto ist repariert geworden" ✗ → "Das Auto ist repariert worden" ✓.`;

const KONJUNKTIV_II = `KONJUNKTIV II – GIẢ ĐỊNH, LỊCH SỰ, LỜI KHUYÊN

Dùng cho điều không có thật, ước muốn, lời đề nghị lịch sự và lời khuyên.

CẤU TRÚC CƠ BẢN
• würde + Infinitiv (dùng được với hầu hết động từ)
  Ich würde gern nach Deutschland reisen.

CÁC DẠNG THƯỜNG DÙNG
• sein   → wäre      Ich wäre gern reich.
• haben  → hätte     Ich hätte mehr Zeit.
• können → könnte    Könntest du mir helfen?
• müssen → müsste    Du müsstest mehr lernen.
• dürfen → dürfte    Das dürfte stimmen.
• werden → würde     Es würde besser sein.

LỜI ĐỀ NGHỊ LỊCH SỰ
• Könnten Sie mir bitte helfen?
• Ich hätte eine Frage.
• Würden Sie das Fenster öffnen?

ĐIỀU KIỆN KHÔNG THẬT
• Wenn ich Zeit hätte, würde ich kommen.
  (Nếu tôi có thời gian, tôi sẽ đến – nhưng thực tế không có.)
• Wenn ich du wäre, würde ich mit ihm sprechen.

LỜI KHUYÊN
• Du solltest mehr schlafen. (sollte – Konjunktiv II của sollen)
• Du könntest den Arzt fragen.

PHÂN BIỆT THẬT / GIẢ ĐỊNH
• Có thể xảy ra:  Wenn es regnet, bleibe ich zu Hause. (Präsens)
• Giả định:       Wenn es regnen würde, würde ich zu Hause bleiben. (Konjunktiv II)`;

const KONJUNKTIV_II_TIP = `MẸO NHỚ

• Lịch sự hơn "können/müssen" → dùng "könnten/müssten".
• "würde + Infinitiv" dùng được với hầu hết động từ, nhưng sein/haben/können dùng dạng riêng: wäre/hätte/könnte.
• Câu điều kiện không thật: cả hai vế thường dùng Konjunktiv II.
• Đừng nhầm "würde" (Konjunktiv II của werden) với "wurde" (Präteritum của werden).
• Bẫy: "Ich würde sein glücklich" ✗ → "Ich wäre glücklich" ✓.`;

export const GRAMMAR_LESSONS: GrammarLessonSeed[] = [
  {
    id: 'grammatik-a1-akkusativ',
    level: 'a1',
    theme: 'Akkusativ',
    title: 'Ngữ pháp A1: Akkusativ – mạo từ và đại từ',
    estimatedMinutes: 8,
    blocks: [
      textBlock('grammatik-a1-akkusativ-text', AKKUSATIV),
      tipBlock('grammatik-a1-akkusativ-tip', AKKUSATIV_TIP),
    ],
    keys: {},
  },
  {
    id: 'grammatik-a1-modalverben',
    level: 'a1',
    theme: 'Modalverben',
    title: 'Ngữ pháp A1: Modalverben – động từ khuyết thiếu',
    estimatedMinutes: 8,
    blocks: [
      textBlock('grammatik-a1-modalverben-text', MODALVERBEN),
      tipBlock('grammatik-a1-modalverben-tip', MODALVERBEN_TIP),
    ],
    keys: {},
  },
  {
    id: 'grammatik-a2-perfekt',
    level: 'a2',
    theme: 'Perfekt',
    title: 'Ngữ pháp A2: Perfekt – thì hoàn thành',
    estimatedMinutes: 12,
    blocks: [
      textBlock('grammatik-a2-perfekt-text', PERFEKT),
      {
        id: 'grammatik-a2-perfekt-ex1',
        type: 'exercise',
        stimuli: [],
        items: [
          mcq('g3q1', 1, '___ du gestern ins Kino gegangen?', [
            'Hast',
            'Bist',
            'Haben',
            'Seid',
          ]),
          fillIn('g3q2', 2, 'Ich habe gestern ein Buch ___ (kaufen).', 'Partizip II'),
          mcq('g3q3', 3, 'Welcher Satz ist richtig?', [
            'Ich habe nach Berlin gefahren.',
            'Ich bin nach Berlin gefahren.',
            'Ich habe nach Berlin gefahrt.',
            'Ich bin nach Berlin gefahrt.',
          ]),
        ],
      },
      tipBlock('grammatik-a2-perfekt-tip', PERFEKT_TIP),
    ],
    keys: {
      g3q1: choiceKey('b', '"gehen" là động từ chuyển động → dùng "sein": du bist gegangen.'),
      g3q2: textKey(['gekauft'], '"kaufen" là động từ yếu → ge- + kauf + -t = gekauft.'),
      g3q3: choiceKey(
        'b',
        '"nach Berlin fahren" không có tân ngữ → dùng "sein": ich bin nach Berlin gefahren.'
      ),
    },
  },
  {
    id: 'grammatik-a2-nebensaetze',
    level: 'a2',
    theme: 'Nebensätze',
    title: 'Ngữ pháp A2: Nebensätze – weil, dass, ob',
    estimatedMinutes: 12,
    blocks: [
      textBlock('grammatik-a2-nebensaetze-text', NEBENSAETZE),
      {
        id: 'grammatik-a2-nebensaetze-ex1',
        type: 'exercise',
        stimuli: [],
        items: [
          mcq('g4q1', 1, 'Ich bleibe zu Hause, ___ ich krank bin.', [
            'weil',
            'dass',
            'denn',
            'deshalb',
          ]),
          fillIn('g4q2', 2, 'Ich weiß nicht, ___ er heute kommt.', 'Liên từ'),
          mcq('g4q3', 3, 'Welcher Satz ist richtig?', [
            'Weil es regnet, ich bleibe zu Hause.',
            'Weil es regnet, bleibe ich zu Hause.',
            'Weil es regnet, ich zu Hause bleibe.',
            'Weil regnet es, ich bleibe zu Hause.',
          ]),
        ],
      },
      tipBlock('grammatik-a2-nebensaetze-tip', NEBENSAETZE_TIP),
    ],
    keys: {
      g4q1: choiceKey('a', '"weil" diễn tả lý do và đẩy động từ "bin" xuống cuối câu.'),
      g4q2: textKey(['ob'], 'Câu hỏi gián tiếp yes/no dùng "ob" (không dùng "dass").'),
      g4q3: choiceKey(
        'b',
        'Mệnh đề phụ đứng đầu → mệnh đề chính bắt đầu bằng động từ: ..., bleibe ich ...'
      ),
    },
  },
  {
    id: 'grammatik-b1-passiv',
    level: 'b1',
    theme: 'Passiv',
    title: 'Ngữ pháp B1: Passiv – câu bị động',
    estimatedMinutes: 10,
    blocks: [
      textBlock('grammatik-b1-passiv-text', PASSIV),
      tipBlock('grammatik-b1-passiv-tip', PASSIV_TIP),
    ],
    keys: {},
  },
  {
    id: 'grammatik-b1-konjunktiv-2',
    level: 'b1',
    theme: 'Konjunktiv II',
    title: 'Ngữ pháp B1: Konjunktiv II – giả định và lịch sự',
    estimatedMinutes: 12,
    blocks: [
      textBlock('grammatik-b1-konjunktiv-2-text', KONJUNKTIV_II),
      {
        id: 'grammatik-b1-konjunktiv-2-ex1',
        type: 'exercise',
        stimuli: [],
        items: [
          mcq('g6q1', 1, '___ Sie mir bitte helfen?', ['Können', 'Könnten', 'Konnten', 'Kann']),
          fillIn('g6q2', 2, 'Wenn ich mehr Zeit ___, würde ich mehr lesen.', 'Konjunktiv II'),
          mcq('g6q3', 3, 'Welcher Satz gibt einen Rat?', [
            'Ich habe keine Zeit.',
            'Du solltest mehr schlafen.',
            'Ich schlafe viel.',
            'Er schläft jetzt.',
          ]),
        ],
      },
      tipBlock('grammatik-b1-konjunktiv-2-tip', KONJUNKTIV_II_TIP),
    ],
    keys: {
      g6q1: choiceKey('b', 'Lời nhờ lịch sự dùng Konjunktiv II: Könnten Sie ...?'),
      g6q2: textKey(['hätte'], 'Câu điều kiện không thật: wenn + hätte (Konjunktiv II của haben).'),
      g6q3: choiceKey('b', '"solltest" (Konjunktiv II của sollen) dùng để đưa ra lời khuyên.'),
    },
  },
];
