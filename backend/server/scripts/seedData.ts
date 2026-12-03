export type ExamSkill = 'lesen' | 'hoeren' | 'schreiben' | 'sprechen';
export type ExamProvider = 'goethe' | 'telc' | 'oesd' | 'testdaf';
export type ExamContentType = 'exam' | 'practice';
export type ExamLevel = 'a1' | 'a2' | 'b1' | 'b2' | 'c1';

export interface QuestionOption {
  id: string;
  label: string;
  text: string;
}

export interface ExamQuestion {
  id: string;
  number: number;
  questionText: string;
  questionType?: 'multiple-choice' | 'fill-in';
  options?: QuestionOption[];
  correctAnswerId?: string;
  correctAnswerText?: string;
  acceptedAnswers?: string[];
  wordBank?: string[];
  blankPlaceholder?: string;
  explanation: string;
  highlightInText?: string;
  vocabHighlights?: { word: string; meaning: string }[];
}

export interface ExamPart {
  partNumber: number;
  partTitle: string;
  instructions: string;
  readingPassage?: string;
  audioScript?: string;
  audioUrl?: string;
  audioStoragePath?: string;
  questions: ExamQuestion[];
  writingTasks?: {
    id: string;
    prompt: string;
    instructions?: string;
    preparationTimeSeconds?: number;
    responseTimeSeconds?: number;
    minimumWords?: number;
    maximumWords?: number;
  }[];
  speakingTasks?: {
    id: string;
    prompt: string;
    instructions?: string;
    preparationTimeSeconds?: number;
    responseTimeSeconds?: number;
    minimumWords?: number;
    maximumWords?: number;
  }[];
  responseGuidance?: string;
  rubric?: { id: string; title: string; description: string; maxPoints: number }[];
}

export interface ExamSeedRecord {
  id: string;
  title: string;
  theme?: ExamProvider;
  provider?: ExamProvider;
  skill?: ExamSkill;
  contentType?: ExamContentType;
  badge: 'A1' | 'A2' | 'B1' | 'B2' | 'C1';
  level: ExamLevel;
  description: string;
  durationMinutes: number;
  questionsCount: number;
  status: 'in-progress' | 'completed' | 'not-started';
  progressPercentage?: number;
  answeredQuestions?: number;
  totalQuestions?: number;
  scoreAchieved?: number;
  maxScore?: number;
  saved: boolean;
  savedDate?: string;
  targetScoreText: string;
  parts: ExamPart[];
}

export interface VocabItem {
  id: string;
  entryId?: string;
  word: string;
  article: 'der' | 'die' | 'das' | '';
  plural: string;
  meaningVi: string;
  exampleDe: string;
  exampleVi: string;
  level: 'A1' | 'A2' | 'B1' | 'B2' | 'C1';
  topic: string;
  bookmarked: boolean;
}

export interface HearingSentence {
  id: string;
  number: number;
  timeRange: string;
  germanText: string;
  phonetic: string;
  vietnameseMeaning: string;
  vocab?: { word: string; meaning: string }[];
}

export interface HearingLesson {
  id: string;
  level: 'A1' | 'A2' | 'B1' | 'B2' | 'C1';
  title: string;
  description: string;
  duration: string;
  questionsCount: number;
  type: 'VIDEO' | 'AUDIO';
  status: 'in-progress' | 'not-started' | 'completed';
  saved?: boolean;
  color: string;
  completedModes: number;
  totalModes: number;
  target: string;
  category?: string;
  sentences?: HearingSentence[];
}

export const INITIAL_HEARING_LESSONS: HearingLesson[] = [
  {
    id: 'horen-1',
    level: 'A1',
    title: 'How to Introduce Yourself in German',
    description: 'Cách tự giới thiệu bản thân bằng tiếng Đức thực tế qua ngữ cảnh đời sống thường nhật.',
    duration: '5 phút',
    questionsCount: 5,
    type: 'VIDEO',
    status: 'in-progress',
    category: 'Daily Conversations',
    color: 'from-[#3c0d3d] to-[#170b31]',
    completedModes: 2,
    totalModes: 3,
    target: 'Mục tiêu: Đạt 100% Shadowing',
    sentences: [
      {
        id: 'h1-s1',
        number: 1,
        timeRange: '00:00 - 00:05',
        germanText: 'Hallo, mein Name ist Lukas und ich komme aus München.',
        phonetic: '[ˈhaloː | maɪn ˈnaːmə ɪst ˈluːkas ʊnt ɪç ˈkɔmə aʊs ˈmʏnçn̩]',
        vietnameseMeaning: 'Xin chào, tên tôi là Lukas và tôi đến từ Munich.',
        vocab: [
          { word: 'der Name (-n)', meaning: 'tên gọi' },
          { word: 'kommen aus', meaning: 'đến từ, xuất xứ từ' }
        ]
      },
      {
        id: 'h1-s2',
        number: 2,
        timeRange: '00:05 - 00:10',
        germanText: 'Ich bin 25 Jahre alt und wohne zurzeit in Berlin.',
        phonetic: '[ɪç bɪn fʏnfʊntˈtsvantsɪç ˈjaːʁə alt ʊnt ˈvoːnə tsuːɐ̯ˈtsaɪt ɪn bɛʁˈliːn]',
        vietnameseMeaning: 'Tôi 25 tuổi và hiện tại tôi đang sinh sống tại Berlin.',
        vocab: [
          { word: 'das Jahr (-e)', meaning: 'năm / tuổi' },
          { word: 'zurzeit', meaning: 'hiện tại, vào lúc này' },
          { word: 'wohnen in', meaning: 'cư trú, sống ở' }
        ]
      },
      {
        id: 'h1-s3',
        number: 3,
        timeRange: '00:10 - 00:16',
        germanText: 'Ich lerne seit drei Monaten Deutsch, weil ich hier arbeiten möchte.',
        phonetic: '[ɪç ˈlɛʁnə zaɪt dʁaɪ ˈmoːnatn̩ dɔɪtʃ | vaɪl ɪç hiːɐ̯ ˈʔaʁbaɪtn̩ ˈmœçtə]',
        vietnameseMeaning: 'Tôi học tiếng Đức được 3 tháng rồi, vì tôi muốn làm việc tại đây.',
        vocab: [
          { word: 'seit', meaning: 'từ / được bao lâu' },
          { word: 'arbeiten', meaning: 'làm việc' },
          { word: 'möchte (mögen)', meaning: 'muốn, ước muốn' }
        ]
      },
      {
        id: 'h1-s4',
        number: 4,
        timeRange: '00:16 - 00:22',
        germanText: 'In meiner Freizeit spiele ich gern Gitarre und koche mit Freunden.',
        phonetic: '[ɪn ˈmaɪnɐ ˈfʁaɪtsaɪt ˈʃpiːlə ɪç ɡɛʁn ɡiˈtaʁə ʊnt ˈkɔxə mɪt ˈfʁɔɪndn̩]',
        vietnameseMeaning: 'Vào thời gian rảnh, tôi thích chơi đàn ghi-ta và nấu ăn cùng bạn bè.',
        vocab: [
          { word: 'die Freizeit', meaning: 'thời gian rảnh rỗi' },
          { word: 'kochen', meaning: 'nấu nướng' },
          { word: 'der Freund (-e)', meaning: 'người bạn' }
        ]
      },
      {
        id: 'h1-s5',
        number: 5,
        timeRange: '00:22 - 00:28',
        germanText: 'Sehr angenehm, Sie kennenzulernen! Freut mich sehr!',
        phonetic: '[zeːɐ̯ ˈʔanɡəˌneːm | ziː ˈkɛnəntsuːˌlɛʁnən | fʁɔɪt mɪç zeːɐ̯]',
        vietnameseMeaning: 'Rất hân hạnh được làm quen với quý vị! Rất vui được gặp bạn!',
        vocab: [
          { word: 'angenehm', meaning: 'dễ chịu / hân hạnh' },
          { word: 'kennenlernen', meaning: 'làm quen, tìm hiểu' },
          { word: 'Freut mich', meaning: 'Rất vui được gặp bạn' }
        ]
      }
    ]
  },
  {
    id: 'horen-2',
    level: 'A2',
    title: 'Café in Berlin – Podcast Hörverstehen',
    description: 'Hội thoại quen thuộc tại một quán cà phê ở Berlin, tập trung phát âm chuẩn và phản xạ nghe hiểu đời sống.',
    duration: '4 phút',
    questionsCount: 5,
    type: 'AUDIO',
    status: 'not-started',
    category: 'Daily Conversations',
    color: 'from-[#0c3d3b] to-[#0b1c31]',
    completedModes: 0,
    totalModes: 3,
    target: 'Podcast hội thoại đời sống Đức',
    sentences: [
      {
        id: 'h2-s1',
        number: 1,
        timeRange: '00:00 - 00:05',
        germanText: 'Guten Tag! Haben Sie noch einen freien Tisch für zwei Personen?',
        phonetic: '[ˈɡuːtn̩ taːk | ˈhaːbn̩ ziː nɔx ˈʔaɪnən ˈfʁaɪən tɪʃ fyːɐ̯ tsvaɪ pɛʁˈzoːnən]',
        vietnameseMeaning: 'Xin chào! Quán mình còn bàn trống nào cho hai người không ạ?',
        vocab: [
          { word: 'der Tisch (-e)', meaning: 'cái bàn' },
          { word: 'frei', meaning: 'trống, tự do' },
          { word: 'die Person (-en)', meaning: 'người' }
        ]
      },
      {
        id: 'h2-s2',
        number: 2,
        timeRange: '00:05 - 00:11',
        germanText: 'Ja natürlich, drinnen am Fenster oder lieber draußen auf der Terrasse?',
        phonetic: '[jaː naˈtyːɐ̯lɪç | ˈdʁɪnən ʔam ˈfɛnstɐ ˈʔoːdɐ ˈliːbɐ ˈdʁaʊsn̩ ʔaʊf deːɐ̯ tɛˈʁasə]',
        vietnameseMeaning: 'Vâng tất nhiên rồi, bàn trong nhà cạnh cửa sổ hay quý khách thích ngồi ngoài ban công hơn?',
        vocab: [
          { word: 'drinnen', meaning: 'bên trong' },
          { word: 'draußen', meaning: 'bên ngoài' },
          { word: 'die Terrasse (-n)', meaning: 'sân thượng / hiên ngoài trời' }
        ]
      },
      {
        id: 'h2-s3',
        number: 3,
        timeRange: '00:11 - 00:17',
        germanText: 'Wir möchten bitte draußen sitzen, das Wetter ist heute so herrlich sonnig.',
        phonetic: '[viːɐ̯ ˈmœçtn̩ ˈbɪtə ˈdʁaʊsn̩ ˈzɪtsn̩ | das ˈvɛtɐ ɪst ˈhɔɪtə zoː ˈhɛʁlɪç ˈzɔnɪç]',
        vietnameseMeaning: 'Chúng tôi muốn ngồi bên ngoài, thời tiết hôm nay trời nắng đẹp tuyệt vời.',
        vocab: [
          { word: 'sitzen', meaning: 'ngồi' },
          { word: 'herrlich', meaning: 'tuyệt vời, rực rỡ' },
          { word: 'sonnig', meaning: 'nhiều nắng' }
        ]
      },
      {
        id: 'h2-s4',
        number: 4,
        timeRange: '00:17 - 00:24',
        germanText: 'Ich nehme einen großen Cappuccino mit Hafermilch und ein Stück Apfelkuchen.',
        phonetic: '[ɪç ˈneːmə ˈʔaɪnən ˈɡʁoːsn̩ kapʊˈtʃiːnoː mɪt ˈhaːfɐˌmɪlç ʊnt ˈʔaɪn ʃtʏk ˈʔapfl̩ˌkuːxn̩]',
        vietnameseMeaning: 'Tôi gọi một cốc cappuccino lớn với sữa yến mạch và một miếng bánh táo.',
        vocab: [
          { word: 'die Hafermilch', meaning: 'sữa yến mạch' },
          { word: 'das Stück (-e)', meaning: 'miếng, mẩu' },
          { word: 'der Apfelkuchen', meaning: 'bánh ngọt nhân táo' }
        ]
      },
      {
        id: 'h2-s5',
        number: 5,
        timeRange: '00:24 - 00:30',
        germanText: 'Kann ich bitte mit Karte bezahlen, oder akzeptieren Sie nur Bargeld?',
        phonetic: '[kan ɪç ˈbɪtə mɪt ˈkaʁtə bəˈtsaːlən | ˈʔoːdɐ ʔaktzɛpˈtiːʁən ziː nuːɐ̯ ˈbaːɐ̯ˌɡɛlt]',
        vietnameseMeaning: 'Tôi có thể thanh toán bằng thẻ được không, hay quán chỉ nhận tiền mặt?',
        vocab: [
          { word: 'bezahlen', meaning: 'thanh toán, trả tiền' },
          { word: 'das Bargeld', meaning: 'tiền mặt' },
          { word: 'die Karte (-n)', meaning: 'thẻ ngân hàng' }
        ]
      }
    ]
  },
  {
    id: 'horen-3',
    level: 'B1',
    title: "Kiki's Delivery Service (Deutsche Synchronisation)",
    description: 'Dịch vụ giao hàng của Kiki (bản lồng tiếng Đức chuẩn với phần chú thích âm chuẩn Berlin).',
    duration: '1 phút',
    questionsCount: 5,
    type: 'VIDEO',
    status: 'not-started',
    category: 'Cartoon & Anime',
    color: 'from-[#2b0d43] to-[#170b31]',
    completedModes: 0,
    totalModes: 3,
    target: 'Luyện nghe tốc độ tự nhiên',
    sentences: [
      {
        id: 'h3-s1',
        number: 1,
        timeRange: '00:00 - 00:06',
        germanText: 'Wenn eine junge Hexe dreizehn Jahre alt wird, muss sie das Elternhaus verlassen.',
        phonetic: '[vɛn ˈʔaɪnə ˈjʊŋə ˈhɛksə ˈdʁaɪˌtseːn ˈjaːʁə ʔalt vɪʁt | mʊs ziː das ˈʔɛltɐnˌhaʊs fɛɐ̯ˈlasn̩]',
        vietnameseMeaning: 'Khi một phù thủy trẻ tròn mười ba tuổi, cô bé phải rời khỏi mái nhà của cha mẹ.',
        vocab: [
          { word: 'die Hexe (-n)', meaning: 'phù thủy' },
          { word: 'das Elternhaus', meaning: 'nhà của cha mẹ' },
          { word: 'verlassen', meaning: 'rời bỏ, xa rời' }
        ]
      },
      {
        id: 'h3-s2',
        number: 2,
        timeRange: '00:06 - 00:13',
        germanText: 'Sie sucht sich eine fremde Stadt am Meer, um dort ein ganzes Jahr lang allein zu leben.',
        phonetic: '[ziː zuːxt zɪç ˈʔaɪnə ˈfʁɛmdə ʃtat ʔam meːɐ̯ | ʔʊm dɔʁt ʔaɪn ˈɡantsəs jaːɐ̯ laŋ ʔaˈlaɪn tsuː ˈleːbn̩]',
        vietnameseMeaning: 'Cô tìm kiếm một thành phố xa lạ bên bờ biển để sinh sống tự lập một mình trong suốt một năm.',
        vocab: [
          { word: 'fremd', meaning: 'xa lạ, ngoại quốc' },
          { word: 'das Meer (-e)', meaning: 'biển' },
          { word: 'allein leben', meaning: 'sống một mình / tự lập' }
        ]
      },
      {
        id: 'h3-s3',
        number: 3,
        timeRange: '00:13 - 00:19',
        germanText: 'Auf meinem fliegenden Besen habe ich einen schnellen Lieferservice eröffnet.',
        phonetic: '[ʔaʊf ˈmaɪnəm ˈfliːɡn̩dn̩ ˈbeːzn̩ ˈhaːbə ɪç ˈʔaɪnən ˈʃnɛln̩ ˈliːfɐˌzœːɐ̯vɪs ʔɛɐ̯ˈʔœfnət]',
        vietnameseMeaning: 'Trên chiếc chổi bay của mình, tôi đã mở một dịch vụ giao hàng nhanh chóng.',
        vocab: [
          { word: 'der Besen (-)', meaning: 'cái chổi' },
          { word: 'fliegend', meaning: 'biết bay' },
          { word: 'eröffnen', meaning: 'khai trương, thành lập' }
        ]
      },
      {
        id: 'h3-s4',
        number: 4,
        timeRange: '00:19 - 00:26',
        germanText: 'Manchmal verliere ich den Mut, doch meine Freunde schenken mir neue Zuversicht.',
        phonetic: '[ˈmançmaːl fɛɐ̯ˈliːʁə ɪç deːn muːt | dɔx ˈmaɪnə ˈfʁɔɪndə ˈʃɛŋkn̩ miːɐ̯ ˈnɔɪə ˈtsuːfɐˌzɪçt]',
        vietnameseMeaning: 'Đôi lúc tôi đánh mất dũng khí, nhưng những người bạn luôn tiếp thêm cho tôi niềm tin mới.',
        vocab: [
          { word: 'der Mut', meaning: 'lòng can đảm, dũng khí' },
          { word: 'die Zuversicht', meaning: 'sự lạc quan, niềm tin vào tương lai' }
        ]
      },
      {
        id: 'h3-s5',
        number: 5,
        timeRange: '00:26 - 00:33',
        germanText: 'Folge stets deinem eigenen Herzen, dann wirst du deine wahre Zauberkraft wiederfinden.',
        phonetic: '[ˈfɔlɡə ʃteːts ˈdaɪnəm ˈʔaɪɡnən ˈhɛʁtsn̩ | dan vɪʁst duː ˈdaɪnə ˈvaːʁə ˈtsaʊbɐˌkʁaft ˈviːdɐˌfɪndn̩]',
        vietnameseMeaning: 'Hãy luôn làm theo tiếng gọi trái tim mình, rồi bạn sẽ tìm lại được sức mạnh phép thuật chân chính.',
        vocab: [
          { word: 'stets', meaning: 'luôn luôn' },
          { word: 'die Zauberkraft', meaning: 'sức mạnh phép thuật' },
          { word: 'wiederfinden', meaning: 'tìm lại được' }
        ]
      }
    ]
  },
  {
    id: 'horen-4',
    level: 'B1',
    title: 'Goethe B1 - Durchsagen am Hauptbahnhof & Flughafen',
    description: 'Bộ 5 thông báo công cộng thực tế chuẩn đề thi Goethe B1 Hörverstehen Teil 1.',
    duration: '6 phút',
    questionsCount: 5,
    type: 'AUDIO',
    status: 'not-started',
    category: 'Goethe',
    color: 'from-[#17203d] to-[#0c1228]',
    completedModes: 0,
    totalModes: 3,
    target: 'Luyện nghe phản xạ thông báo ga tàu & sân bay',
    sentences: [
      {
        id: 'h4-s1',
        number: 1,
        timeRange: '00:00 - 00:08',
        germanText: 'Achtung an Gleis 4: Der Intercity-Express nach Hamburg hat heute voraussichtlich 25 Minuten Verspätung.',
        phonetic: '[ˈʔaxtʊŋ ʔan ɡlaɪs fiːɐ̯ | deːɐ̯ ˈɪntɐsɪti ʔɛksˈpʁɛs naːx ˈhambʊʁk hat ˈhɔɪtə foːɐ̯ˈʔaʊszɪçtlɪç fʏnfʊntˈtsvantsɪç miˈnuːtn̩ fɛɐ̯ˈʃpɛːtʊŋ]',
        vietnameseMeaning: 'Xin chú ý tại đường ray số 4: Tàu cao tốc ICE đi Hamburg hôm nay dự kiến sẽ chậm 25 phút.',
        vocab: [
          { word: 'das Gleis (-e)', meaning: 'đường ray ga tàu' },
          { word: 'die Verspätung (-en)', meaning: 'sự trễ giờ, chậm trễ' },
          { word: 'voraussichtlich', meaning: 'dự kiến, ước tính' }
        ]
      },
      {
        id: 'h4-s2',
        number: 2,
        timeRange: '00:08 - 00:15',
        germanText: 'Grund dafür ist eine technische Störung an der Weiche bei Göttingen. Wir bitten um Ihr Verständnis.',
        phonetic: '[ɡʁʊnt daːˈfyːɐ̯ ɪst ˈʔaɪnə ˈtɛçnɪʃə ˈʃtøːʁʊŋ ʔan deːɐ̯ ˈvaɪçə baɪ ˈɡœtɪŋən | viːɐ̯ ˈbɪtn̩ ʔʊm ʔiːɐ̯ fɛɐ̯ˈʃtɛntnɪs]',
        vietnameseMeaning: 'Nguyên nhân là do sự cố kỹ thuật ở khúc chuyển ray gần Göttingen. Chúng tôi mong quý khách thông cảm.',
        vocab: [
          { word: 'die Störung (-en)', meaning: 'sự cố, trục trặc' },
          { word: 'das Verständnis', meaning: 'sự thấu hiểu, thông cảm' }
        ]
      },
      {
        id: 'h4-s3',
        number: 3,
        timeRange: '00:15 - 00:23',
        germanText: 'Reisende nach Hannover nutzen bitte als Ausweichmöglichkeit den Regional-Express auf Gleis 2.',
        phonetic: '[ˈʁaɪzn̩də naːx haˈnoːfɐ ˈnʊtsn̩ ˈbɪtə ʔals ˈʔaʊsvaɪçˌmøːklɪçkaɪt deːn ʁeɡi̯oˈnaːlʔɛksˌpʁɛs ʔaʊf ɡlaɪs tsvaɪ]',
        vietnameseMeaning: 'Hành khách đi Hannover xin vui lòng chuyển sang chuyến tàu Regional-Express tại đường ray số 2.',
        vocab: [
          { word: 'der Reisende (-n)', meaning: 'hành khách, người đi du lịch' },
          { word: 'die Ausweichmöglichkeit', meaning: 'phương án thay thế' }
        ]
      },
      {
        id: 'h4-s4',
        number: 4,
        timeRange: '00:23 - 00:30',
        germanText: 'Fluggäste nach Frankfurt: Bitte begeben Sie sich unverzüglich zum Ausgang B22.',
        phonetic: '[ˈfluːkˌɡɛstə naːx ˈfʁaŋkfʊʁt | ˈbɪtə bəˈɡeːbn̩ ziː zɪç ʔʊnfɛɐ̯ˈtsyːklɪç tsʊm ˈʔaʊsɡaŋ beː tsvaɪʊntˈtsvantsɪç]',
        vietnameseMeaning: 'Hành khách bay đi Frankfurt: Xin vui lòng di chuyển ngay lập tức tới cửa khởi hành B22.',
        vocab: [
          { word: 'der Fluggast (¨-e)', meaning: 'hành khách máy bay' },
          { word: 'unverzüglich', meaning: 'ngay lập tức, không trì hoãn' },
          { word: 'der Ausgang (¨-e)', meaning: 'cửa ra / cổng boarding' }
        ]
      },
      {
        id: 'h4-s5',
        number: 5,
        timeRange: '00:30 - 00:38',
        germanText: 'Das Einsteigen für Passagiere mit Kleinkindern sowie der Business Class beginnt in wenigen Augenblicken.',
        phonetic: '[das ˈʔaɪnˌʃtaɪɡn̩ fyːɐ̯ pasaˈʒiːʁə mɪt ˈklaɪnˌkɪndɐn zoːˈviː deːɐ̯ ˈbɪznəs klaːs bəˈɡɪnt ʔɪn ˈveːnɪɡn̩ ˈʔaʊɡn̩ˌblɪkn̩]',
        vietnameseMeaning: 'Lượt lên tàu bay dành cho hành khách có trẻ nhỏ cũng như hạng thương gia sẽ bắt đầu trong giây lát.',
        vocab: [
          { word: 'das Einsteigen', meaning: 'việc lên xe / lên máy bay' },
          { word: 'der Augenblick (-e)', meaning: 'chốc lát, khoảnh khắc' }
        ]
      }
    ]
  },
  {
    id: 'horen-5',
    level: 'B1',
    title: 'telc B1 - Radiointerview: Gesunder Schlaf & Lebensstil',
    description: 'Phỏng vấn chuyên gia tâm lý học trên đài phát thanh về tác động của giấc ngủ và ánh sáng xanh.',
    duration: '5 phút',
    questionsCount: 5,
    type: 'AUDIO',
    status: 'not-started',
    category: 'telc',
    color: 'from-[#0d342b] to-[#071915]',
    completedModes: 0,
    totalModes: 3,
    target: 'Chuyên đề thấu hiểu quan điểm trong bài phỏng vấn',
    sentences: [
      {
        id: 'h5-s1',
        number: 1,
        timeRange: '00:00 - 00:07',
        germanText: 'Herzlich willkommen, Frau Doktor Weber! Warum leiden heutzutage so viele Menschen unter Schlafmangel?',
        phonetic: '[ˈhɛʁtslɪç vɪlˈkɔmən | fʁaʊ ˈdɔktoːɐ̯ ˈveːbɐ | vaːˈʁʊm ˈlaɪdn̩ ˈhɔɪtsuːˌtaːɡə zoː ˈfiːlə ˈmɛnʃn̩ ˈʔʊntɐ ˈʃlaːfˌmaŋl̩]',
        vietnameseMeaning: 'Nhiệt liệt chào mừng Tiến sĩ Weber! Vì sao ngày nay có quá nhiều người phải chịu cảnh thiếu ngủ?',
        vocab: [
          { word: 'leiden unter', meaning: 'chịu đựng, khổ sở vì cái gì' },
          { word: 'der Schlafmangel', meaning: 'sự thiếu ngủ' }
        ]
      },
      {
        id: 'h5-s2',
        number: 2,
        timeRange: '00:07 - 00:15',
        germanText: 'Ein Hauptgrund ist die übermäßige Bildschirmnutzung von Smartphones direkt vor dem Zubettgehen.',
        phonetic: '[ʔaɪn ˈhaʊptˌɡʁʊnt ɪst diː ˈʔyːbɐˌmɛːsɪɡə ˈbɪltʃɪʁmˌnʊtsʊŋ fɔn ˈsmaːɐ̯tfoːns diˈʁɛkt foːɐ̯ deːm tsuːˈbɛtˌɡeːən]',
        vietnameseMeaning: 'Một nguyên nhân hàng đầu là việc sử dụng màn hình điện thoại thông minh quá mức ngay trước giờ đi ngủ.',
        vocab: [
          { word: 'der Hauptgrund (¨-e)', meaning: 'nguyên nhân chủ yếu' },
          { word: 'übermäßig', meaning: 'quá mức, thái quá' },
          { word: 'das Zubettgehen', meaning: 'việc lên giường đi ngủ' }
        ]
      },
      {
        id: 'h5-s3',
        number: 3,
        timeRange: '00:15 - 00:23',
        germanText: 'Das blaue Licht hemmt die Ausschüttung des Schlafhormons Melatonin im Gehirn.',
        phonetic: '[das ˈblaʊə lɪçt hɛmt diː ˈʔaʊsˌʃʏtʊŋ dɛs ˈʃlaːfˌhɔʁmoːns melaˈtoːniːn ʔɪm ɡəˈhɪʁn]',
        vietnameseMeaning: 'Ánh sáng xanh ức chế sự sản sinh hormone giấc ngủ melatonin bên trong não bộ.',
        vocab: [
          { word: 'hemmen', meaning: 'ức chế, cản trở' },
          { word: 'das Gehirn (-e)', meaning: 'não bộ' }
        ]
      },
      {
        id: 'h5-s4',
        number: 4,
        timeRange: '00:23 - 00:30',
        germanText: 'Ich rate meinen Patientinnen und Patienten, das Schlafzimmer mindestens eine Stunde vorher lüften.',
        phonetic: '[ʔɪç ˈʁaːtə ˈmaɪnən patsɪˈɛntɪnən ʊnt patsɪˈɛntn̩ | das ˈʃlaːfˌtsɪmɐ ˈmɪndəstəns ˈʔaɪnə ˈʃtʊndə foːɐ̯ˈheːɐ̯ tsʊ ˈlʏftn̩]',
        vietnameseMeaning: 'Tôi khuyên bệnh nhân nên mở cửa thông gió phòng ngủ ít nhất một tiếng trước khi ngủ.',
        vocab: [
          { word: 'raten (rät / riet / geraten)', meaning: 'khuyên bảo' },
          { word: 'lüften', meaning: 'mở cửa thông gió, đón khí tươi' }
        ]
      },
      {
        id: 'h5-s5',
        number: 5,
        timeRange: '00:30 - 00:38',
        germanText: 'Eine kühle Raumtemperatur von etwa 18 Grad fördert nachweislich die Tiefschlafphase.',
        phonetic: '[ˈʔaɪnə ˈkyːlə ˈʁaʊmˌtɛmpəʁaˌtuːɐ̯ fɔn ˈʔɛtvaː ˈʔaxtˌtseːn ɡʁaːt ˈfœʁdɐt ˈnaːxvaɪslɪç diː ˈtiːfˌʃlaːfˌfaːzə]',
        vietnameseMeaning: 'Nhiệt độ phòng mát mẻ khoảng 18 độ C đã được chứng minh là thúc đẩy giai đoạn ngủ sâu.',
        vocab: [
          { word: 'fördern', meaning: 'thúc đẩy, hỗ trợ' },
          { word: 'nachweislich', meaning: 'đã được chứng minh qua thực nghiệm' },
          { word: 'die Tiefschlafphase', meaning: 'pha ngủ sâu' }
        ]
      }
    ]
  },
  {
    id: 'horen-6',
    level: 'B2',
    title: 'Berlin Street Interview - Was bedeutet Heimat?',
    description: 'Phỏng vấn người dân bản xứ Berlin về định nghĩa "Heimat" (Quê hương) và sự gắn kết văn hóa.',
    duration: '4 phút',
    questionsCount: 5,
    type: 'VIDEO',
    status: 'not-started',
    category: 'Phỏng vấn đường phố',
    color: 'from-[#381f08] to-[#1a0e03]',
    completedModes: 0,
    totalModes: 3,
    target: 'Luyện nghe tốc độ nói chuyện tự nhiên của người bản ngữ Đức',
    sentences: [
      {
        id: 'h6-s1',
        number: 1,
        timeRange: '00:00 - 00:06',
        germanText: 'Hallo zusammen! Heute fragen wir Passanten hier am Alexanderplatz: Was bedeutet Heimat für Sie?',
        phonetic: '[ˈhaloː tsuːˈzamən | ˈhɔɪtə ˈfʁaːɡn̩ viːɐ̯ paˈsantn̩ hiːɐ̯ ʔam ʔalɛkˈsandɐˌplats | vas bəˈdɔɪtət ˈhaɪmaːt fyːɐ̯ ziː]',
        vietnameseMeaning: 'Chào các bạn! Hôm nay chúng tôi hỏi những người đi đường tại quảng trường Alexanderplatz: Quê hương có ý nghĩa gì đối với bạn?',
        vocab: [
          { word: 'der Passant (-en)', meaning: 'người đi đường, khách bộ hành' },
          { word: 'die Heimat', meaning: 'quê hương, xứ sở' }
        ]
      },
      {
        id: 'h6-s2',
        number: 2,
        timeRange: '00:06 - 00:13',
        germanText: 'Für mich ist Heimat kein fester geografischer Ort, sondern ein Gefühl der Geborgenheit bei Freunden.',
        phonetic: '[fyːɐ̯ mɪç ɪst ˈhaɪmaːt kaɪn ˈfɛstɐ ɡeːoˈɡʁaːfɪʃɐ ʔɔʁt | ˈzɔndɐn ʔaɪn ɡəˈfyːl deːɐ̯ ɡəˈbɔʁɡn̩haɪt baɪ ˈfʁɔɪndn̩]',
        vietnameseMeaning: 'Với tôi, quê hương không phải là một địa điểm cố định, mà là cảm giác bình yên, ấm áp bên bạn bè.',
        vocab: [
          { word: 'geografisch', meaning: 'thuộc về địa lý' },
          { word: 'die Geborgenheit', meaning: 'cảm giác an toàn, che chở, bình yên' }
        ]
      },
      {
        id: 'h6-s3',
        number: 3,
        timeRange: '00:13 - 00:20',
        germanText: 'Man kann sich überall zuhause fühlen, solange man von Menschen umgeben ist, die man schätzt.',
        phonetic: '[man kan zɪç ˈʔyːbɐˈʔal tsuːˈhaʊzə ˈfyːlən | zoːˈlaŋə man fɔn ˈmɛnʃn̩ ʔʊmˈɡeːbn̩ ɪst | diː man ʃɛtst]',
        vietnameseMeaning: 'Người ta có thể cảm thấy như ở nhà ở bất cứ đâu, miễn là được bao quanh bởi những người mình trân quý.',
        vocab: [
          { word: 'zuhause fühlen', meaning: 'cảm giác như ở nhà' },
          { word: 'schätzen', meaning: 'trân trọng, quý mến' }
        ]
      },
      {
        id: 'h6-s4',
        number: 4,
        timeRange: '00:20 - 00:27',
        germanText: 'Heimat riecht für mich nach dem frischen Sauerteigbrot meiner Großmutter am Sonntagmorgen.',
        phonetic: '[ˈhaɪmaːt ʁiːçt fyːɐ̯ mɪç naːx deːm ˈfʁɪʃn̩ ˈzaʊɐˌtaɪkˌbʁoːt ˈmaɪnɐ ˈɡʁoːsˌmʊtɐ ʔam ˈzɔntaːkˌmɔʁɡn̩]',
        vietnameseMeaning: 'Quê hương đối với tôi thơm mùi bánh mì men chua của bà tôi vào mỗi sáng Chủ nhật.',
        vocab: [
          { word: 'riechen nach', meaning: 'có mùi thơm / hương vị của cái gì' },
          { word: 'der Sauerteig', meaning: 'bột chua lên men tự nhiên' }
        ]
      },
      {
        id: 'h6-s5',
        number: 5,
        timeRange: '00:27 - 00:34',
        germanText: 'Es sind diese kleinen Erinnerungen, die uns ein Leben lang prägen und begleiten.',
        phonetic: '[ʔɛs zɪnt ˈdiːzə ˈklaɪnən ʔɛɐ̯ˈʔɪnəʁʊŋən | diː ʔʊns ʔaɪn ˈleːbn̩ laŋ ˈpʁɛːɡn̩ ʊnt bəˈɡlaɪtn̩]',
        vietnameseMeaning: 'Chính những kỷ niệm nhỏ bé ấy là thứ định hình và đồng hành cùng ta suốt cả cuộc đời.',
        vocab: [
          { word: 'die Erinnerung (-en)', meaning: 'kỷ niệm, ký ức' },
          { word: 'prägen', meaning: 'định hình, khắc sâu dấu ấn' },
          { word: 'begleiten', meaning: 'đồng hành, đi cùng' }
        ]
      }
    ]
  }
];

export const INITIAL_HOEREN_EXAMS: ExamSeedRecord[] = [
  {
    id: 'goethe-b1-hoeren-test-1',
    title: 'Goethe-Zertifikat B1 - Hören Test 1',
    theme: 'goethe',
    skill: 'hoeren',
    badge: 'B1',
    level: 'b1',
    description: 'Modellsatz chính thức Goethe B1 phần thi Nghe: Teil 1 (5 thông báo ngắn tại ga tàu, siêu thị, sân bay) và Teil 2 (Bài thuyết trình du lịch sinh thái).',
    durationMinutes: 40,
    questionsCount: 8,
    status: 'not-started',
    progressPercentage: 0,
    answeredQuestions: 0,
    totalQuestions: 8,
    saved: false,
    targetScoreText: 'Mục tiêu: Đạt 24/30 điểm Hören',
    parts: [
      {
        partNumber: 1,
        partTitle: 'Teil 1: Fünf kurze Durchsagen am Bahnhof und Flughafen',
        instructions: 'Sie hören fünf kurze Texte. Sie hören jeden Text zweimal. Wählen Sie bei jeder Aufgabe die richtige Lösung A, B hoặc C.',
        readingPassage: `HÖRTEXT TEIL 1 (LỜI THOẠI TRANSCRIPT):

[Text 1 - Durchsage am Bahnhof]:
Achtung an Gleis 4: Der Intercity-Express ICE 582 nach Hamburg über Hannover mit planmäßiger Abfahrt um 14:15 Uhr hat heute voraussichtlich 25 Minuten Verspätung. Grund dafür ist eine Stellwerkstörung bei Göttingen. Reisende nach Hannover nutzen bitte als Ausweichmöglichkeit den Regional-Express auf Gleis 2.

[Text 2 - Durchsage im Supermarkt]:
Liebe Kundinnen und Kunden unseres Bio-Marktes: Wegen unseres fünfjährigen Jubiläums erhalten Sie heute auf alle frischen Obst- und Gemüsesorten 20 Prozent Rabatt an der Kasse. Zudem lädt unsere Bio-Bäckerei ab 15 Uhr zu einer kostenlosen Verkostung unseres neuen Vollkornbrotes ein.

[Text 3 - Anrufbeantworter]:
Guten Tag! Hier ist der automatische Anrufbeantworter der Zahnarztpraxis Dr. Weidemann. Unsere Praxis ist wegen Urlaubs bis zum 15. November geschlossen. In dringenden zahnärztlichen Notfällen wenden Sie sich bitte an den zahnärztlichen Notdienst unter der Rufnummer 01805 986788.

[Text 4 - Durchsage am Flughafen]:
Eine dringende Durchsage für Fluggäste des Lufthansa-Fluges LH 2042 nach Berlin-Brandenburg: Das Boarding beginnt ab sofort am Gate B24. Bitte halten Sie Ihren Reisepass sowie die Bordkarte bereit. Fluggäste mit Kleinkindern sowie Reisende der Business Class dürfen zuerst an Bord gehen.`,
        audioScript: `Achtung an Gleis 4: Der Intercity-Express ICE 582 nach Hamburg über Hannover hat heute voraussichtlich 25 Minuten Verspätung wegen einer Stellwerkstörung bei Göttingen. Reisende nach Hannover nutzen bitte Gleis 2. Liebe Kundinnen und Kunden: Wegen unseres Jubiläums erhalten Sie heute 20 Prozent Rabatt auf alle frischen Obst- und Gemüsesorten. Praxis Dr. Weidemann ist wegen Urlaubs bis zum 15. November geschlossen. Fluggäste nach Berlin: Boarding am Gate B24 beginnt ab sofort.`,
        questions: [
          {
            id: 'gb1-h-q1',
            number: 1,
            questionText: 'Warum kommt der ICE 582 nach Hamburg verspätet an?',
            options: [
              { id: 'gb1-h-q1-a', label: 'A', text: 'Wegen eines Unwetters mit starkem Schneefall.' },
              { id: 'gb1-h-q1-b', label: 'B', text: 'Wegen einer technischen Stellwerkstörung bei Göttingen.' },
              { id: 'gb1-h-q1-c', label: 'C', text: 'Wegen eines Streiks der Lokführer.' }
            ],
            correctAnswerId: 'gb1-h-q1-b',
            explanation: 'Đáp án B đúng. Thông báo nêu rõ: "Grund dafür ist eine Stellwerkstörung bei Göttingen."',
            highlightInText: 'Grund dafür ist eine Stellwerkstörung bei Göttingen.'
          },
          {
            id: 'gb1-h-q2',
            number: 2,
            questionText: 'Was sollen Reisende nach Hannover tun?',
            options: [
              { id: 'gb1-h-q2-a', label: 'A', text: 'Auf Gleis 4 auf den verspäteten ICE warten.' },
              { id: 'gb1-h-q2-b', label: 'B', text: 'Den Regional-Express auf Gleis 2 nehmen.' },
              { id: 'gb1-h-q2-c', label: 'C', text: 'Mit dem Reisebus vom Bahnhofsvorplatz fahren.' }
            ],
            correctAnswerId: 'gb1-h-q2-b',
            explanation: 'Đáp án B đúng: "Reisende nach Hannover nutzen bitte als Ausweichmöglichkeit den Regional-Express auf Gleis 2."',
            highlightInText: 'Reisende nach Hannover nutzen bitte als Ausweichmöglichkeit den Regional-Express auf Gleis 2.'
          },
          {
            id: 'gb1-h-q3',
            number: 3,
            questionText: 'Worauf erhalten Kunden im Supermarkt heute einen Preisnachlass?',
            options: [
              { id: 'gb1-h-q3-a', label: 'A', text: 'Auf alle frischen Obst- und Gemüsesorten.' },
              { id: 'gb1-h-q3-b', label: 'B', text: 'Auf sämtliche Backwaren und Kuchen.' },
              { id: 'gb1-h-q3-c', label: 'C', text: 'Nur auf Fleisch und Milchprodukte.' }
            ],
            correctAnswerId: 'gb1-h-q3-a',
            explanation: 'Đáp án A chính xác: "erhalten Sie heute auf alle frischen Obst- und Gemüsesorten 20 Prozent Rabatt an der Kasse."',
            highlightInText: 'auf alle frischen Obst- und Gemüsesorten 20 Prozent Rabatt an der Kasse'
          },
          {
            id: 'gb1-h-q4',
            number: 4,
            questionText: 'Bis wann bleibt die Zahnarztpraxis Dr. Weidemann geschlossen?',
            options: [
              { id: 'gb1-h-q4-a', label: 'A', text: 'Bis zum 5. November.' },
              { id: 'gb1-h-q4-b', label: 'B', text: 'Bis zum 15. November.' },
              { id: 'gb1-h-q4-c', label: 'C', text: 'Bis zum Ende des Monats.' }
            ],
            correctAnswerId: 'gb1-h-q4-b',
            explanation: 'Đáp án B đúng theo lời nhắn hộp thư thoại: "Unsere Praxis ist wegen Urlaubs bis zum 15. November geschlossen."',
            highlightInText: 'Unsere Praxis ist wegen Urlaubs bis zum 15. November geschlossen.'
          }
        ]
      },
      {
        partNumber: 2,
        partTitle: 'Teil 2: Radio-Vortrag über sanften Tourismus im Schwarzwald',
        instructions: 'Sie hören einen Vortrag im Radio. Sie hören den Text zweimal. Wählen Sie bei den Aufgaben die richtige Lösung A, B hoặc C.',
        readingPassage: `HÖRTEXT TEIL 2 (LỜI THOẠI TRANSCRIPT):

Moderatorin: Herzlich willkommen zu unserer wöchentlichen Radiosendung „Natur und Reisen“. Heute widmen wir uns einem zukunftsweisenden Modellprojekt im Schwarzwald: dem nachhaltigen Tourismus. Immer mehr Feriengäste suchen Ruhe und Erholung, ohne dabei die Umwelt zu belasten.

Zu Gast ist heute Frau Dr. Leonie Bergmann, Koordinatorin für sanften Tourismus in Baden-Württemberg.

Frau Dr. Bergmann: Guten Tag! Unser Konzept beruht auf drei Säulen. Die wichtigste Säule ist die umweltfreundliche Mobilität. Jeder Übernachtungsgast in unserer Region erhält die sogenannte KONUS-Gästekarte. Mit dieser Karte können Urlauber alle Busse und Nahverkehrszüge im gesamten Schwarzwald völlig kostenfrei nutzen. Dadurch lassen über 70 Prozent der Touristen ihr Auto während des gesamten Urlaubs auf dem Hotelparkplatz stehen.

Die zweite Säule betrifft die Gastronomie. 85 Prozent der teilnehmenden Gaststätten beziehen ihre Zutaten von regionalen Bio-Bauernhöfen im Umkreis von maximal 50 Kilometern. Das garantiert frischeste Lebensmittel und spart unnötige Transportemissionen. Und die dritte Säule ist die Umweltbildung: Geschulte Naturführer vermitteln Wanderern und Schulklassen den respektvollen Umgang mit der heimischen Flora und Fauna.`,
        audioScript: `Herzlich willkommen zu Natur und Reisen. Unser Konzept für nachhaltigen Tourismus im Schwarzwald beruht auf drei Säulen: kostenlose Nutzung von Bussen und Zügen mit der Gästekarte, regionale Bio-Zutaten aus maximal 50 Kilometern Entfernung sowie geführte Wanderungen zur Umweltbildung durch geschulte Naturführer.`,
        questions: [
          {
            id: 'gb1-h-q5',
            number: 5,
            questionText: 'Was ist das Hauptziel des Tourismusprojekts im Schwarzwald?',
            options: [
              { id: 'gb1-h-q5-a', label: 'A', text: 'Die Anzahl der ausländischen Touristen zu verdoppeln.' },
              { id: 'gb1-h-q5-b', label: 'B', text: 'Urlaub und Erholung ohne Belastung der Natur zu ermöglichen.' },
              { id: 'gb1-h-q5-c', label: 'C', text: 'Den Bau neuer Luxushotels im Nationalpark zu fördern.' }
            ],
            correctAnswerId: 'gb1-h-q5-b',
            explanation: 'Đáp án B đúng: "Immer mehr Feriengäste suchen Ruhe und Erholung, ohne dabei die Umwelt zu belasten."',
            highlightInText: 'Ruhe und Erholung, ohne dabei die Umwelt zu belasten'
          },
          {
            id: 'gb1-h-q6',
            number: 6,
            questionText: 'Welchen Vorteil bietet die KONUS-Gästekarte?',
            options: [
              { id: 'gb1-h-q6-a', label: 'A', text: 'Kostenlose Mahlzeiten in allen Restaurants.' },
              { id: 'gb1-h-q6-b', label: 'B', text: 'Freie Fahrt mit allen Bussen und Nahverkehrszügen in der Region.' },
              { id: 'gb1-h-q6-c', label: 'C', text: 'Kostenloses Parken für das Privatauto in allen Städten.' }
            ],
            correctAnswerId: 'gb1-h-q6-b',
            explanation: 'Đáp án B đúng: "Mit dieser Karte können Urlauber alle Busse und Nahverkehrszüge im gesamten Schwarzwald völlig kostenfrei nutzen."',
            highlightInText: 'alle Busse und Nahverkehrszüge im gesamten Schwarzwald völlig kostenfrei nutzen'
          },
          {
            id: 'gb1-h-q7',
            number: 7,
            questionText: 'Woher stammen die Zutaten der teilnehmenden Restaurants?',
            options: [
              { id: 'gb1-h-q7-a', label: 'A', text: 'Von Bio-Bauernhöfen im Umkreis von höchstens 50 km.' },
              { id: 'gb1-h-q7-b', label: 'B', text: 'Aus internationalen Großmärkten in Frankreich.' },
              { id: 'gb1-h-q7-c', label: 'C', text: 'Ausschließlich aus eigenen Hotelgärten.' }
            ],
            correctAnswerId: 'gb1-h-q7-a',
            explanation: 'Đáp án A đúng: "beziehen ihre Zutaten von regionalen Bio-Bauernhöfen im Umkreis von maximal 50 Kilometern."',
            highlightInText: 'regionalen Bio-Bauernhöfen im Umkreis von maximal 50 Kilometern'
          },
          {
            id: 'gb1-h-q8',
            number: 8,
            questionText: 'Welche Aufgabe haben die geschulten Naturführer?',
            options: [
              { id: 'gb1-h-q8-a', label: 'A', text: 'Tickets für den öffentlichen Nahverkehr zu kontrollieren.' },
              { id: 'gb1-h-q8-b', label: 'B', text: 'Den respektvollen Umgang mit der heimischen Natur vermitteln.' },
              { id: 'gb1-h-q8-c', label: 'C', text: 'Gäste bei Regen mit Kleinbussen abzuholen.' }
            ],
            correctAnswerId: 'gb1-h-q8-b',
            explanation: 'Đáp án B đúng: "Geschulte Naturführer vermitteln Wanderern und Schulklassen den respektvollen Umgang mit der heimischen Flora und Fauna."',
            highlightInText: 'vermitteln Wanderern und Schulklassen den respektvollen Umgang mit der heimischen Flora und Fauna'
          }
        ]
      }
    ]
  },
  {
    id: 'telc-b1-hoeren-test-1',
    title: 'telc Deutsch B1 - Hören Test 1',
    theme: 'telc',
    skill: 'hoeren',
    badge: 'B1',
    level: 'b1',
    description: 'Đề thi thử telc B1 Hören Teil 1 (Thông báo thời sự Richtig/Falsch) & Teil 2 (Phỏng vấn đài phát thanh), có audio script và đáp án chi tiết.',
    durationMinutes: 35,
    questionsCount: 6,
    status: 'not-started',
    progressPercentage: 0,
    answeredQuestions: 0,
    totalQuestions: 6,
    saved: false,
    targetScoreText: 'Mục tiêu: Đạt 20/25 điểm telc',
    parts: [
      {
        partNumber: 1,
        partTitle: 'Teil 1: Kurze Radionachrichten und Meldungen',
        instructions: 'Sie hören drei kurze Radionachrichten. Sie hören jeden Text einmal. Entscheiden Sie, ob die Aussage richtig oder falsch ist.',
        readingPassage: `HÖRTEXT TEIL 1 (TRANSCRIPT):

Nachricht 1: Ab dem kommenden Montag müssen Autofahrer in Köln mit erheblichen Behinderungen rechnen. Wegen dringend notwendiger Sanierungsarbeiten wird die Severinsbrücke stadteinwärts für zwei Wochen vollständig für den Autoverkehr gesperrt. Straßenbahnen und Radfahrer können die Brücke jedoch weiterhin uneingeschränkt nutzen.

Nachricht 2: Die Stadtbibliothek Leipzig meldet einen neuen Besucherrekord für das vergangene Jahr. Besonders die neu eingerichtete digitale Spiele- und Lernwerkstatt für Jugendliche erfreute sich riesiger Beliebtheit. Über 30.000 Jugendliche nutzten das kostenlose Angebot für Hausaufgabenhilfe und Programmierkurse.

Nachricht 3: Am morgigen Samstag veranstaltet das Deutsche Rote Kreuz auf dem Rathausplatz in Frankfurt eine große Typisierungsaktion für Knochenmarkspender. Gesucht werden gesunde Freiwillige zwischen 18 und 45 Jahren. Ein kurzer Wangenabstrich genügt bereits, um Leben zu retten.`,
        audioScript: `In Köln wird die Severinsbrücke ab Montag für zwei Wochen stadteinwärts für Autos gesperrt. Straßenbahnen fahren weiter. Stadtbibliothek Leipzig feiert Besucherrekord dank neuer Lernwerkstatt für Jugendliche. Am Samstag DRK-Aktion für Knochenmarkspender in Frankfurt für alle zwischen 18 und 45 Jahren.`,
        questions: [
          {
            id: 'tb1-h-q1',
            number: 1,
            questionText: 'Die Severinsbrücke in Köln ist für alle Verkehrsmittel inklusive Straßenbahnen komplett gesperrt.',
            options: [
              { id: 'tb1-h-q1-r', label: 'Richtig', text: 'Richtig' },
              { id: 'tb1-h-q1-f', label: 'Falsch', text: 'Falsch' }
            ],
            correctAnswerId: 'tb1-h-q1-f',
            explanation: 'Đáp án Falsch. Bản tin nêu rõ: "Straßenbahnen und Radfahrer können die Brücke jedoch weiterhin uneingeschränkt nutzen" (Xe điện và xe đạp vẫn đi lại bình thường).',
            highlightInText: 'Straßenbahnen und Radfahrer können die Brücke jedoch weiterhin uneingeschränkt nutzen'
          },
          {
            id: 'tb1-h-q2',
            number: 2,
            questionText: 'In der Leipziger Stadtbibliothek müssen Jugendliche für die Programmierkurse eine Gebühr bezahlen.',
            options: [
              { id: 'tb1-h-q2-r', label: 'Richtig', text: 'Richtig' },
              { id: 'tb1-h-q2-f', label: 'Falsch', text: 'Falsch' }
            ],
            correctAnswerId: 'tb1-h-q2-f',
            explanation: 'Đáp án Falsch. Bản tin nói: "Über 30.000 Jugendliche nutzten das kostenlose Angebot..." (khóa học hoàn toàn miễn phí).',
            highlightInText: 'nutzten das kostenlose Angebot für Hausaufgabenhilfe und Programmierkurse'
          },
          {
            id: 'tb1-h-q3',
            number: 3,
            questionText: 'Für die DRK-Spenderaktion in Frankfurt ist eine Blutabnahme zwingend erforderlich.',
            options: [
              { id: 'tb1-h-q3-r', label: 'Richtig', text: 'Richtig' },
              { id: 'tb1-h-q3-f', label: 'Falsch', text: 'Falsch' }
            ],
            correctAnswerId: 'tb1-h-q3-f',
            explanation: 'Đáp án Falsch. Bản tin nêu rõ: "Ein kurzer Wangenabstrich genügt bereits" (chỉ cần quệt niêm mạc má, không cần lấy máu).',
            highlightInText: 'Ein kurzer Wangenabstrich genügt bereits, um Leben zu retten.'
          }
        ]
      },
      {
        partNumber: 2,
        partTitle: 'Teil 2: Radio-Interview über gesunde Ernährung am Arbeitsplatz',
        instructions: 'Sie hören ein Interview im Radio mit Dr. Claudia Franke. Wählen Sie bei den Aufgaben die richtige Lösung A, B hoặc C.',
        readingPassage: `HÖRTEXT TEIL 2 (TRANSCRIPT):

Moderator: Herzlich willkommen zu unserer Vormittagssendung „Fit im Alltag“. Bei uns im Studio ist heute die renommierte Ernährungswissenschaftlerin Dr. Claudia Franke. Frau Dr. Franke, viele Berufstätige im Büro klagen über das gefürchtete Nachmittagstief nach dem Kantinenessen. Was läuft da schief?

Dr. Franke: Ein großes Problem ist die typische Kantinenkost: Schnitzel, Currywurst mit Pommes oder dicke Sahnesaucen. Diese fett- und kohlenhydratreichen Speisen entziehen dem Gehirn Energie, weil der Magen intensiv mit der Verdauung beschäftigt ist. Wer stattdessen zu einer bunten Schüssel Salat mit Kichererbsen, Quinoa und einer Portion Lachs greift, fühlt sich nach der Pause vital und fit.

Moderator: Und was ist mit Getränken? Kaffee gilt ja als der Lebensretter im Büro.

Dr. Franke: Eine Tasse nach dem Aufstehen ist völlig in Ordnung. Aber ab der dritten oder vierten Tasse bewirkt Koffein oft innere Unruhe und stört den Nachtschlaf. Das Beste bleibt ausreichend stilles Wasser: mindestens zwei Liter pro Arbeitstag. Oft verwechselt der Körper Durst mit Heißhunger auf Süßigkeiten.`,
        audioScript: `Herzlich willkommen zu Fit im Alltag. Frau Dr. Franke rät Berufstätigen, auf fettige Kantinenkost wie Pommes zu verzichten und stattdessen Salat mit Lachs zu essen. Mindestens zwei Liter Wasser pro Tag trinken.`,
        questions: [
          {
            id: 'tb1-h-q4',
            number: 4,
            questionText: 'Was ist laut Dr. Franke der Hauptgrund für das Nachmittagstief im Büro?',
            options: [
              { id: 'tb1-h-q4-a', label: 'A', text: 'Zu wenig Schlaf in der vorherigen Nacht.' },
              { id: 'tb1-h-q4-b', label: 'B', text: 'Schwere, fett- und kohlenhydratreiche Mahlzeiten in der Kantine.' },
              { id: 'tb1-h-q4-c', label: 'C', text: 'Schlechte Belüftung in den Büroräumen.' }
            ],
            correctAnswerId: 'tb1-h-q4-b',
            explanation: 'Đáp án B đúng. Bác sĩ giải thích: "Diese fett- und kohlenhydratreichen Speisen entziehen dem Gehirn Energie...".',
            highlightInText: 'Diese fett- und kohlenhydratreichen Speisen entziehen dem Gehirn Energie'
          },
          {
            id: 'tb1-h-q5',
            number: 5,
            questionText: 'Welche Mittagsspeise empfiehlt Dr. Franke für mehr Energie am Nachmittag?',
            options: [
              { id: 'tb1-h-q5-a', label: 'A', text: 'Bunter Salat mit Kichererbsen, Quinoa und Lachs.' },
              { id: 'tb1-h-q5-b', label: 'B', text: 'Ein doppeltes Schnitzel mit Bratkartoffeln.' },
              { id: 'tb1-h-q5-c', label: 'C', text: 'Ein großes Stück Sahnetorte mit Kaffee.' }
            ],
            correctAnswerId: 'tb1-h-q5-a',
            explanation: 'Đáp án A đúng: "Wer stattdessen zu einer bunten Schüssel Salat mit Kichererbsen, Quinoa und einer Portion Lachs greift, fühlt sich nach der Pause vital und fit."',
            highlightInText: 'Salat mit Kichererbsen, Quinoa und einer Portion Lachs'
          },
          {
            id: 'tb1-h-q6',
            number: 6,
            questionText: 'Wie viel Wasser sollten Arbeitende laut Empfehlung täglich trinken?',
            options: [
              { id: 'tb1-h-q6-a', label: 'A', text: 'Höchstens einen halben Liter.' },
              { id: 'tb1-h-q6-b', label: 'B', text: 'Mindestens zwei Liter stilles Wasser pro Arbeitstag.' },
              { id: 'tb1-h-q6-c', label: 'C', text: 'Nur wenn man Durst verspürt.' }
            ],
            correctAnswerId: 'tb1-h-q6-b',
            explanation: 'Đáp án B đúng: "Das Beste bleibt ausreichend stilles Wasser: mindestens zwei Liter pro Arbeitstag."',
            highlightInText: 'mindestens zwei Liter pro Arbeitstag'
          }
        ]
      }
    ]
  },
  {
    id: 'goethe-a2-hoeren-test-1',
    title: 'Goethe-Zertifikat A2 - Hören Test 1',
    theme: 'goethe',
    skill: 'hoeren',
    badge: 'A2',
    level: 'a2',
    description: 'Đề thi thử A2 Goethe phần thi Nghe: Teil 1 (Hội thoại đời sống thường ngày) và Teil 2 (Thông báo tại trung tâm mua sắm và bến xe).',
    durationMinutes: 30,
    questionsCount: 5,
    status: 'not-started',
    progressPercentage: 0,
    answeredQuestions: 0,
    totalQuestions: 5,
    saved: false,
    targetScoreText: 'Mục tiêu: Đạt 20/25 điểm A2',
    parts: [
      {
        partNumber: 1,
        partTitle: 'Teil 1: Alltagsgespräche im Büro und Café',
        instructions: 'Sie hören fünf kurze Gespräche. Sie hören jeden Text zweimal. Wählen Sie die richtige Lösung A, B hoặc C.',
        readingPassage: `HÖRTEXT TEIL 1 (TRANSCRIPT):

Gespräch 1:
Marco: Hallo Sarah, treffen wir uns heute Abend im Kino?
Sarah: Gerne Marco, aber der Film beginnt erst um 20 Uhr. Wollen wir vorher noch ab 18:30 Uhr eine Pizza essen gehen?
Marco: Ja, super Idee! Dann treffen wir uns direkt vor der Pizzeria Luigi am Marktplatz.

Gespräch 2:
Kundin: Guten Tag, ich suche ein Geschenk für meinen Mann. Haben Sie diesen Pullover auch in Blau und Größe L?
Verkäufer: Moment bitte, ich schaue kurz im Lager nach... Leider haben wir Blau nur in M da, aber in Grau und Dunkelgrün hätten wir noch Größe L vorrätig.
Kundin: Dann nehme ich den dunkelgrünen, der gefällt ihm sicher auch.`,
        audioScript: `Marco und Sarah treffen sich um 18:30 Uhr vor der Pizzeria Luigi am Marktplatz, um vor dem Film Pizza zu essen. Die Kundin kauft den Pullover in Dunkelgrün und Größe L für ihren Mann.`,
        questions: [
          {
            id: 'ga2-h-q1',
            number: 1,
            questionText: 'Wo treffen sich Marco und Sarah heute Abend?',
            options: [
              { id: 'ga2-h-q1-a', label: 'A', text: 'Direkt im Kinosaal.' },
              { id: 'ga2-h-q1-b', label: 'B', text: 'Vor der Pizzeria Luigi am Marktplatz.' },
              { id: 'ga2-h-q1-c', label: 'C', text: 'An der Bushaltestelle.' }
            ],
            correctAnswerId: 'ga2-h-q1-b',
            explanation: 'Đáp án B đúng. Marco nói: "Dann treffen wir uns direkt vor der Pizzeria Luigi am Marktplatz."',
            highlightInText: 'vor der Pizzeria Luigi am Marktplatz'
          },
          {
            id: 'ga2-h-q2',
            number: 2,
            questionText: 'Um wie viel Uhr treffen sich die beiden zum Essen?',
            options: [
              { id: 'ga2-h-q2-a', label: 'A', text: 'Um 18:30 Uhr.' },
              { id: 'ga2-h-q2-b', label: 'B', text: 'Um 20:00 Uhr.' },
              { id: 'ga2-h-q2-c', label: 'C', text: 'Um 19:15 Uhr.' }
            ],
            correctAnswerId: 'ga2-h-q2-a',
            explanation: 'Đáp án A đúng. Sarah đề xuất: "Wollen wir vorher noch ab 18:30 Uhr eine Pizza essen gehen?"',
            highlightInText: 'ab 18:30 Uhr eine Pizza essen gehen'
          },
          {
            id: 'ga2-h-q3',
            number: 3,
            questionText: 'Welchen Pullover kauft die Kundin für ihren Mann?',
            options: [
              { id: 'ga2-h-q3-a', label: 'A', text: 'Den blauen in Größe M.' },
              { id: 'ga2-h-q3-b', label: 'B', text: 'Den dunkelgrünen in Größe L.' },
              { id: 'ga2-h-q3-c', label: 'C', text: 'Den grauen in Größe S.' }
            ],
            correctAnswerId: 'ga2-h-q3-b',
            explanation: 'Đáp án B đúng. Người mua nói: "Dann nehme ich den dunkelgrünen, der gefällt ihm sicher auch."',
            highlightInText: 'Dann nehme ich den dunkelgrünen'
          }
        ]
      },
      {
        partNumber: 2,
        partTitle: 'Teil 2: Ansagen im Kaufhaus Galleria',
        instructions: 'Sie hören Durchsagen im Kaufhaus. Wählen Sie die richtige Lösung.',
        readingPassage: `HÖRTEXT TEIL 2 (TRANSCRIPT):

Durchsage:
Achtung liebe Kundinnen und Kunden: In der Kinderabteilung im zweiten Stock sucht der kleine Felix seine Mutter. Felix ist fünf Jahre alt, trägt eine blaue Jacke und eine gelbe Mütze. Die Mutter möchte bitte unverzüglich zur Kundeninformation im Erdgeschoss kommen. Ihr Sohn wartet dort wohlbehalten mit einer Mitarbeiterin auf sie.`,
        audioScript: `Achtung Durchsage: In der Kinderabteilung sucht der kleine Felix seine Mutter. Felix trägt eine blaue Jacke und gelbe Mütze. Die Mutter möchte bitte zur Kundeninformation im Erdgeschoss kommen.`,
        questions: [
          {
            id: 'ga2-h-q4',
            number: 4,
            questionText: 'Wo soll die Mutter von Felix hinkommen?',
            options: [
              { id: 'ga2-h-q4-a', label: 'A', text: 'Zur Kundeninformation im Erdgeschoss.' },
              { id: 'ga2-h-q4-b', label: 'B', text: 'In die Spielwarenabteilung im zweiten Stock.' },
              { id: 'ga2-h-q4-c', label: 'C', text: 'Zum Ausgang am Parkplatz.' }
            ],
            correctAnswerId: 'ga2-h-q4-a',
            explanation: 'Đáp án A đúng: "Die Mutter möchte bitte unverzüglich zur Kundeninformation im Erdgeschoss kommen."',
            highlightInText: 'zur Kundeninformation im Erdgeschoss kommen'
          },
          {
            id: 'ga2-h-q5',
            number: 5,
            questionText: 'Was hat der kleine Felix an?',
            options: [
              { id: 'ga2-h-q5-a', label: 'A', text: 'Eine rote Mütze und schwarze Schuhe.' },
              { id: 'ga2-h-q5-b', label: 'B', text: 'Eine blaue Jacke und eine gelbe Mütze.' },
              { id: 'ga2-h-q5-c', label: 'C', text: 'Einen grünen Pullover mit Jeans.' }
            ],
            correctAnswerId: 'ga2-h-q5-b',
            explanation: 'Đáp án B đúng theo thông báo: "Felix trägt eine blaue Jacke und eine gelbe Mütze."',
            highlightInText: 'trägt eine blaue Jacke und eine gelbe Mütze'
          }
        ]
      }
    ]
  }
];

export const INITIAL_EXAMS: ExamSeedRecord[] = [
  {
    id: 'goethe-b1-test-1',
    title: 'Goethe-Zertifikat B1 - Lesen Test 1',
    theme: 'goethe',
    badge: 'B1',
    level: 'b1',
    description: 'Modellsatz chính thức cho kỳ thi B1 Goethe gồm các phần đọc hiểu với chủ đề đời sống, môi trường và công việc tại Đức.',
    durationMinutes: 65,
    questionsCount: 12,
    status: 'in-progress',
    progressPercentage: 80,
    answeredQuestions: 24,
    totalQuestions: 30,
    saved: true,
    savedDate: '24/10',
    targetScoreText: 'Mục tiêu: Đạt 26/30 điểm',
    parts: [
      {
        partNumber: 1,
        partTitle: 'Teil 1: Blogbeitrag & Persönliche Erfahrungen',
        instructions: 'Lesen Sie den Text und die Aufgaben 1 bis 6 dazu. Wählen Sie bei jeder Aufgabe die richtige Lösung.',
        readingPassage: `Liebe Leserinnen und Leser,

vor einem Jahr habe ich mein Abitur gemacht. Viele meiner Freunde haben sofort mit dem Studium begonnen oder eine Berufsausbildung angefangen. Ich war mir aber noch überhaupt nicht sicher, was ich beruflich machen wollte. Deshalb habe ich mich für ein Freiwilliges Ökologisches Jahr (FÖJ) in einem Nationalpark im Schwarzwald entschieden.

Am Anfang war es gar nicht so einfach: Ich musste früh aufstehen, oft bei Regen draußen im Wald arbeiten und Pfade für Wanderer reparieren. Außerdem lebte ich zum ersten Mal nicht mehr bei meinen Eltern, sondern in einer kleinen WG mit zwei anderen Freiwilligen. Wir mussten selbst kochen, einkaufen und die Wohnung putzen.

Doch schon nach wenigen Wochen habe ich die Natur und die Gemeinschaft lieben gelernt. Wir haben Informationsbroschüren für Touristen verfasst, Führungen für Schulklassen organisiert und seltene Tierarten beobachtet. Besonders die Arbeit mit Kindern hat mir überraschend viel Freude bereitet.

Jetzt ist das Jahr fast vorbei. Ich weiß nun ganz genau, was ich will: Ich werde im kommenden Wintersemester Forstwissenschaft und Waldökologie in Freiburg studieren. Für mich war das FÖJ die beste Entscheidung meines Lebens. Ich kann es jedem jungen Menschen nur empfehlen, der nach der Schule noch klare Orientierung sucht. Ich wollte nicht direkt wieder am Schreibtisch sitzen und Bücher wälzen, sondern praktische Lebenserfahrung sammeln.

Euer Julian`,
        questions: [
          {
            id: 'gb1-q1',
            number: 1,
            questionText: 'Was hat Julian direkt nach dem Abitur gemacht?',
            options: [
              { id: 'gb1-q1-a', label: 'A', text: 'Er hat sofort an der Universität mit dem Studium begonnen.' },
              { id: 'gb1-q1-b', label: 'B', text: 'Er hat sich für ein Freiwilliges Ökologisches Jahr (FÖJ) entschieden.' },
              { id: 'gb1-q1-c', label: 'C', text: 'Er hat direkt eine feste Berufsausbildung im Betrieb angefangen.' }
            ],
            correctAnswerId: 'gb1-q1-b',
            explanation: 'Đáp án B đúng. Trong bài viết, Julian chia sẻ rằng sau khi tốt nghiệp cấp 3, anh chưa biết nên theo nghề gì nên đã chọn tham gia năm tình nguyện sinh thái (FÖJ) tại Rừng Đen.',
            highlightInText: 'Ich war mir aber noch überhaupt nicht sicher, was ich beruflich machen wollte. Deshalb habe ich mich für ein Freiwilliges Ökologisches Jahr (FÖJ) in einem Nationalpark im Schwarzwald entschieden.',
            vocabHighlights: [
              { word: 'das Abitur', meaning: 'Bằng tốt nghiệp phổ thông trung học ở Đức' },
              { word: 'Freiwilliges Ökologisches Jahr (FÖJ)', meaning: 'Năm tình nguyện bảo vệ sinh thái / môi trường' }
            ]
          },
          {
            id: 'gb1-q2',
            number: 2,
            questionText: 'Was fand Julian am Anfang seines FÖJ besonders anstrengend?',
            options: [
              { id: 'gb1-q2-a', label: 'A', text: 'Die lange Bahnfahrt zum Nationalpark.' },
              { id: 'gb1-q2-b', label: 'B', text: 'Die körperliche Arbeit bei schlechtem Wetter und das frühe Aufstehen.' },
              { id: 'gb1-q2-c', label: 'C', text: 'Den ständigen Streit mit seinen Mitbewohnern in der WG.' }
            ],
            correctAnswerId: 'gb1-q2-b',
            explanation: 'Đáp án B đúng. Đoạn 2 nói: "Am Anfang war es gar nicht so einfach: Ich musste früh aufstehen, oft bei Regen draußen im Wald arbeiten..."',
            highlightInText: 'Ich musste früh aufstehen, oft bei Regen draußen im Wald arbeiten und Pfade für Wanderer reparieren.',
            vocabHighlights: [
              { word: 'körperliche Arbeit', meaning: 'lao động chân tay / thể lực' },
              { word: 'der Pfad (-e)', meaning: 'con đường mòn' }
            ]
          },
          {
            id: 'gb1-q3',
            number: 3,
            questionText: 'Welche Aufgabe hat Julian während des Jahres am meisten begeistert?',
            options: [
              { id: 'gb1-q3-a', label: 'A', text: 'Das Kochen für die Wohngemeinschaft.' },
              { id: 'gb1-q3-b', label: 'B', text: 'Das Reparieren von Zäunen und Werkzeugen.' },
              { id: 'gb1-q3-c', label: 'C', text: 'Die Führungen und pädagogische Arbeit mit Schulkindern.' }
            ],
            correctAnswerId: 'gb1-q3-c',
            explanation: 'Đáp án C đúng. Julian chia sẻ: "Besonders die Arbeit mit Kindern hat mir überraschend viel Freude bereitet."',
            highlightInText: 'Besonders die Arbeit mit Kindern hat mir überraschend viel Freude bereitet.'
          },
          {
            id: 'gb1-q4',
            number: 4,
            questionText: 'Was plant Julian für seine unmittelbare Zukunft?',
            options: [
              { id: 'gb1-q4-a', label: 'A', text: 'Er möchte im Nationalpark als fester Förster angestellt werden.' },
              { id: 'gb1-q4-b', label: 'B', text: 'Er beginnt ein forstwissenschaftliches Studium in Freiburg.' },
              { id: 'gb1-q4-c', label: 'C', text: 'Er will noch ein weiteres Freiwilligenjahr im Ausland machen.' }
            ],
            correctAnswerId: 'gb1-q4-b',
            explanation: 'Đáp án B đúng. Đoạn cuối: "Ich werde im kommenden Wintersemester Forstwissenschaft und Waldökologie in Freiburg studieren."',
            highlightInText: 'Ich werde im kommenden Wintersemester Forstwissenschaft und Waldökologie in Freiburg studieren.'
          },
          {
            id: 'gb1-q5',
            number: 5,
            questionText: 'Điền từ còn thiếu vào chỗ trống: Julian wollte nach dem Abitur nicht direkt wieder am Schreibtisch sitzen und Bücher [ ___ ], sondern praktische Lebenserfahrung sammeln.',
            questionType: 'fill-in',
            correctAnswerText: 'wälzen',
            acceptedAnswers: ['wälzen', 'walzen'],
            wordBank: ['wälzen', 'kaufen', 'drucken', 'lesen'],
            blankPlaceholder: 'Gõ từ tiếng Đức cần điền...',
            explanation: 'Đáp án chính xác là "wälzen". Trong đoạn cuối, Julian sử dụng thành ngữ tiếng Đức phổ biến: "Bücher wälzen" (vùi đầu nghiên cứu sách vở, miệt mài học hành).',
            highlightInText: 'Ich wollte nicht direkt wieder am Schreibtisch sitzen und Bücher wälzen, sondern praktische Lebenserfahrung sammeln.',
            vocabHighlights: [
              { word: 'Bücher wälzen', meaning: 'vùi đầu vào sách vở, dùi mài kinh sử' }
            ]
          },
          {
            id: 'gb1-q6',
            number: 6,
            questionText: 'Điền tên địa danh vào chỗ trống: Im kommenden Wintersemester wird Julian Forstwissenschaft und Waldökologie in [ ___ ] studieren.',
            questionType: 'fill-in',
            correctAnswerText: 'Freiburg',
            acceptedAnswers: ['Freiburg', 'freiburg'],
            wordBank: ['Freiburg', 'München', 'Berlin', 'Stuttgart'],
            blankPlaceholder: 'Gõ tên thành phố...',
            explanation: 'Đáp án đúng là "Freiburg". Đoạn cuối bài đọc: "Ich werde im kommenden Wintersemester Forstwissenschaft und Waldökologie in Freiburg studieren."',
            highlightInText: 'Ich werde im kommenden Wintersemester Forstwissenschaft und Waldökologie in Freiburg studieren.'
          }
        ]
      },
      {
        partNumber: 2,
        partTitle: 'Teil 2: Pressebericht & Information',
        instructions: 'Lesen Sie den Text aus einer deutschen Tageszeitung und beantworten Sie die Multiple-Choice-Fragen.',
        readingPassage: `München testet autofreie Sonntage im Stadtzentrum

Immer mehr europäische Großstädte suchen nach wirksamen Konzepten gegen Feinstaubbelastung, Lärm und dichten Verkehr. Ab dem kommenden Monat startet die bayerische Landeshauptstadt München ein Pilotprojekt: An jedem ersten Sonntag des Monats wird der historische Altstadtring zwischen 09:00 und 19:00 Uhr komplett für den motorisierten Individualverkehr gesperrt.

Ausgenommen von der Regelung sind lediglich Rettungsfahrzeuge, Taxis mit Fahrgästen, Elektrobusse des öffentlichen Nahverkehrs sowie Anwohner mit speziellem Parkausweis. Für Fußgänger, Radfahrer und Inlineskater steht der gesamte Straßenraum frei zur Verfügung. Zahlreiche Cafés und Restaurants erhalten zudem die Erlaubnis, zusätzliche Tische und Stühle auf den Bürgersteigen aufzustellen.

Einzelhändler äußerten zunächst gemischte Reaktionen. Während Modegeschäfte Umsatzeinbußen befürchteten, blicken Gastronomen und Kulturveranstalter optimistisch auf das Vorhaben. Umweltverbände fordern unterdessen, die Maßnahme baldmöglichst auf weitere Stadtteile auszuweiten, falls die Schadstoffmessungen positive Ergebnisse zeigen.`,
        questions: [
          {
            id: 'gb1-q7',
            number: 7,
            questionText: 'Wann findet das autofreie Projekt in München statt?',
            options: [
              { id: 'gb1-q7-a', label: 'A', text: 'Jeden Sonntag im gesamten Sommer.' },
              { id: 'gb1-q7-b', label: 'B', text: 'An jedem ersten Sonntag im Monat von 9 bis 19 Uhr.' },
              { id: 'gb1-q7-c', label: 'C', text: 'An allen Feiertagen und Wochenenden rund um die Uhr.' }
            ],
            correctAnswerId: 'gb1-q7-b',
            explanation: 'Đáp án B chính xác theo đoạn 1: "An jedem ersten Sonntag des Monats wird der historische Altstadtring zwischen 09:00 und 19:00 Uhr komplett... gesperrt."',
            highlightInText: 'An jedem ersten Sonntag des Monats wird der historische Altstadtring zwischen 09:00 und 19:00 Uhr komplett für den motorisierten Individualverkehr gesperrt.'
          },
          {
            id: 'gb1-q8',
            number: 8,
            questionText: 'Wer darf trotz der Sperrung mit dem Auto fahren?',
            options: [
              { id: 'gb1-q8-a', label: 'A', text: 'Touristen, die ein Hotel im Zentrum gebucht haben.' },
              { id: 'gb1-q8-b', label: 'B', text: 'Einsatzfahrzeuge, Taxis mit Fahrgästen und berechtigte Anwohner.' },
              { id: 'gb1-q8-c', label: 'C', text: 'Alle Fahrer von Elektro- und Hybridautos.' }
            ],
            correctAnswerId: 'gb1-q8-b',
            explanation: 'Đáp án B đúng. Đoạn 2 ghi rõ: "Ausgenommen von der Regelung sind lediglich Rettungsfahrzeuge, Taxis mit Fahrgästen, Elektrobusse... sowie Anwohner mit speziellem Parkausweis."',
            highlightInText: 'Ausgenommen von der Regelung sind lediglich Rettungsfahrzeuge, Taxis mit Fahrgästen, Elektrobusse des öffentlichen Nahverkehrs sowie Anwohner mit speziellem Parkausweis.'
          }
        ]
      }
    ]
  },

    {
      id: 'goethe-b1-test-2',
      title: 'Goethe-Zertifikat B1 - Lesen Test 2',
      provider: 'goethe',
      skill: 'lesen',
      badge: 'B1',
      level: 'b1',
      description: 'Leseverstehen auf B1-Niveau zum Thema Reparatur und Nachhaltigkeit im Alltag.',
      durationMinutes: 20,
      questionsCount: 5,
      status: 'not-started',
      saved: false,
      targetScoreText: 'Ziel: mindestens 4 von 5 Punkten',
      parts: [
        {
          partNumber: 1,
          partTitle: 'Teil 1: Eine offene Werkstatt im Viertel',
          instructions: 'Lesen Sie den Text und wählen Sie bei jeder Aufgabe die richtige Lösung.',
          readingPassage: `Reparieren statt wegwerfen: Werkstatt im Westend

Seit drei Monaten gibt es im Leipziger Stadtteil Westend eine offene Reparaturwerkstatt. Sie befindet sich in einer ehemaligen Postfiliale in der Lindenstraße. Jeden ersten Samstag im Monat können Besucherinnen und Besucher zwischen 10 und 14 Uhr mit kaputten Alltagsgegenständen vorbeikommen.

Ehrenamtliche Helferinnen und Helfer unterstützen bei der Reparatur von kleinen Elektrogeräten, Fahrrädern und Kleidung. Die Arbeit kostet nichts. Wenn ein Ersatzteil gebraucht wird, bezahlen die Besucherinnen und Besucher nur den Einkaufspreis. Werkzeug ist vor Ort vorhanden.

Eine Anmeldung ist nicht nötig. Wer sich vorher über die Internetseite anmeldet, hilft dem Team jedoch bei der Planung. Besonders bei Geräten mit Akku sollte man auch das Ladegerät oder das passende Kabel mitbringen, damit die Helfer den Fehler besser finden können.

Große Haushaltsgeräte wie Waschmaschinen oder Kühlschränke werden nicht repariert. Dafür ist der Raum zu klein, und für solche Arbeiten braucht man besondere Geräte. Das Team hofft, dass die Werkstatt trotzdem dazu beiträgt, weniger Dinge wegzuwerfen und Menschen aus der Nachbarschaft zusammenzubringen.`,
          questions: [
            {
              id: 'gb1-2-q1',
              number: 1,
              questionText: 'Wo befindet sich die Reparaturwerkstatt?',
              options: [
                { id: 'gb1-2-q1-a', label: 'A', text: 'In einer ehemaligen Postfiliale in der Lindenstraße.' },
                { id: 'gb1-2-q1-b', label: 'B', text: 'In einem großen Elektrogeschäft im Stadtzentrum.' },
                { id: 'gb1-2-q1-c', label: 'C', text: 'In einer Schule im Leipziger Stadtteil Westend.' }
              ],
              correctAnswerId: 'gb1-2-q1-a',
              explanation: 'Đáp án A đúng: xưởng sửa chữa nằm trong một bưu điện cũ trên phố Lindenstraße.',
              highlightInText: 'Sie befindet sich in einer ehemaligen Postfiliale in der Lindenstraße.'
            },
            {
              id: 'gb1-2-q2',
              number: 2,
              questionText: 'Was gilt für die Anmeldung?',
              options: [
                { id: 'gb1-2-q2-a', label: 'A', text: 'Man muss mindestens eine Woche vorher anrufen.' },
                { id: 'gb1-2-q2-b', label: 'B', text: 'Eine Anmeldung ist freiwillig, hilft dem Team aber bei der Planung.' },
                { id: 'gb1-2-q2-c', label: 'C', text: 'Nur angemeldete Personen dürfen die Werkstatt besuchen.' }
              ],
              correctAnswerId: 'gb1-2-q2-b',
              explanation: 'Đáp án B đúng: không bắt buộc đăng ký trước, nhưng thông báo qua trang web sẽ giúp nhóm chuẩn bị.',
              highlightInText: 'Eine Anmeldung ist nicht nötig. Wer sich vorher über die Internetseite anmeldet, hilft dem Team jedoch bei der Planung.'
            },
            {
              id: 'gb1-2-q3',
              number: 3,
              questionText: 'Was sollte man bei einem Gerät mit Akku mitbringen?',
              options: [
                { id: 'gb1-2-q3-a', label: 'A', text: 'Eine neue Batterie.' },
                { id: 'gb1-2-q3-b', label: 'B', text: 'Die Rechnung des Geräts.' },
                { id: 'gb1-2-q3-c', label: 'C', text: 'Das Ladegerät oder das passende Kabel.' }
              ],
              correctAnswerId: 'gb1-2-q3-c',
              explanation: 'Đáp án C đúng: văn bản khuyên mang theo bộ sạc hoặc dây cáp phù hợp.',
              highlightInText: 'Besonders bei Geräten mit Akku sollte man auch das Ladegerät oder das passende Kabel mitbringen'
            },
            {
              id: 'gb1-2-q4',
              number: 4,
              questionText: 'Wie viel kostet die Hilfe der Ehrenamtlichen?',
              options: [
                { id: 'gb1-2-q4-a', label: 'A', text: 'Die Hilfe ist kostenlos; Ersatzteile bezahlt man zum Einkaufspreis.' },
                { id: 'gb1-2-q4-b', label: 'B', text: 'Für jede Reparatur gibt es einen festen Preis.' },
                { id: 'gb1-2-q4-c', label: 'C', text: 'Die Besucher bezahlen nur, wenn die Reparatur nicht gelingt.' }
              ],
              correctAnswerId: 'gb1-2-q4-a',
              explanation: 'Đáp án A đúng: công sửa chữa miễn phí, khách chỉ trả tiền linh kiện theo giá mua.',
              highlightInText: 'Die Arbeit kostet nichts. Wenn ein Ersatzteil gebraucht wird, bezahlen die Besucherinnen und Besucher nur den Einkaufspreis.'
            },
            {
              id: 'gb1-2-q5',
              number: 5,
              questionText: 'Warum repariert das Team keine Waschmaschinen?',
              options: [
                { id: 'gb1-2-q5-a', label: 'A', text: 'Weil dafür der Platz und besondere Geräte fehlen.' },
                { id: 'gb1-2-q5-b', label: 'B', text: 'Weil Besucher keine Haushaltsgeräte mitbringen dürfen.' },
                { id: 'gb1-2-q5-c', label: 'C', text: 'Weil es keine freiwilligen Helfer gibt.' }
              ],
              correctAnswerId: 'gb1-2-q5-a',
              explanation: 'Đáp án A đúng: phòng quá nhỏ và cần thiết bị chuyên dụng cho đồ gia dụng lớn.',
              highlightInText: 'Dafür ist der Raum zu klein, und für solche Arbeiten braucht man besondere Geräte.'
            }
          ]
        }
      ]
    },
    {
    id: 'goethe-a2-test-1',
    title: 'Goethe-Zertifikat A2 - Lesen Test 1',
    theme: 'goethe',
    badge: 'A2',
    level: 'a2',
    description: 'Đề thi trình độ A2: Thông báo, thư điện tử & thông tin cuộc sống thường nhật tại Đức.',
    durationMinutes: 30,
    questionsCount: 8,
    status: 'not-started',
    saved: true,
    savedDate: '18/10',
    targetScoreText: 'Ôn tập trước kỳ thi',
    parts: [
      {
        partNumber: 1,
        partTitle: 'Teil 1: E-Mail & Persönliche Mitteilung',
        instructions: 'Lesen Sie die E-Mail und lösen Sie die Aufgaben 1 bis 4.',
        readingPassage: `Hallo Lisa,

wie geht es dir? Ich hoffe, du hattest eine schöne Woche. 

Ich schreibe dir, weil ich am nächsten Samstag meinen 25. Geburtstag feiere! Die Party findet nicht bei mir zu Hause statt, weil meine Wohnung zu klein ist, sondern im Garten meiner Eltern in Köln-Deutz. Wir fangen um 18:00 Uhr an zu grillen. Es gibt Würstchen, Salate und vegetarische Burger. Wenn du möchtest, kannst du gerne deinen berühmten Schokoladenkuchen mitbringen!

Du musst kein Geschenk kaufen, deine Anwesenheit reicht mir völlig. Bitte gib mir bis Donnerstag Bescheid, ob du kommen kannst, damit ich genug Essen einkaufen kann. Du kannst auch gerne deinen Freund Max mitbringen.

Liebe Grüße
Sarah`,
        questions: [
          {
            id: 'ga2-q1',
            number: 1,
            questionText: 'Wo feiert Sarah ihre Geburtstagsparty am nächsten Samstag?',
            options: [
              { id: 'ga2-q1-a', label: 'A', text: 'In ihrer eigenen kleinen Wohnung.' },
              { id: 'ga2-q1-b', label: 'B', text: 'Im Garten ihrer Eltern in Köln-Deutz.' },
              { id: 'ga2-q1-c', label: 'C', text: 'In einem Restaurant im Stadtzentrum.' }
            ],
            correctAnswerId: 'ga2-q1-b',
            explanation: 'Đáp án B đúng. Sarah viết: "Die Party findet nicht bei mir zu Hause statt, weil meine Wohnung zu klein ist, sondern im Garten meiner Eltern in Köln-Deutz."',
            highlightInText: 'Die Party findet nicht bei mir zu Hause statt, weil meine Wohnung zu klein ist, sondern im Garten meiner Eltern in Köln-Deutz.'
          },
          {
            id: 'ga2-q2',
            number: 2,
            questionText: 'Was soll Lisa zur Feier mitbringen, wenn sie möchte?',
            options: [
              { id: 'ga2-q2-a', label: 'A', text: 'Fleisch zum Grillen' },
              { id: 'ga2-q2-b', label: 'B', text: 'Einen Schokoladenkuchen' },
              { id: 'ga2-q2-c', label: 'C', text: 'Ein teures Geburtstagsgeschenk' }
            ],
            correctAnswerId: 'ga2-q2-b',
            explanation: 'Đáp án B đúng. Sarah viết: "Wenn du möchtest, kannst du gerne deinen berühmten Schokoladenkuchen mitbringen!"',
            highlightInText: 'Wenn du möchtest, kannst du gerne deinen berühmten Schokoladenkuchen mitbringen!'
          },
          {
            id: 'ga2-q3',
            number: 3,
            questionText: 'Bis wann soll Lisa Bescheid geben?',
            options: [
              { id: 'ga2-q3-a', label: 'A', text: 'Bis nächsten Samstag' },
              { id: 'ga2-q3-b', label: 'B', text: 'Bis Donnerstag' },
              { id: 'ga2-q3-c', label: 'C', text: 'Bis morgen Abend' }
            ],
            correctAnswerId: 'ga2-q3-b',
            explanation: 'Đáp án B đúng. "Bitte gib mir bis Donnerstag Bescheid, ob du kommen kannst..."',
            highlightInText: 'Bitte gib mir bis Donnerstag Bescheid, ob du kommen kannst'
          }
        ]
      }
    ]
  },

    {
    id: 'telc-b1-test-1',
    title: 'telc Deutsch B1 - Leseverstehen Test 1',
    theme: 'telc',
    badge: 'B1',
    level: 'b1',
    description: 'Format đề thi telc B1 Zertifikat Deutsch với phần ghép tiêu đề và đọc hiểu chi tiết bài báo đời sống.',
    durationMinutes: 45,
    questionsCount: 10,
    status: 'not-started',
    saved: false,
    targetScoreText: 'Mục tiêu: Đạt 20/25 điểm telc',
    parts: [
      {
        partNumber: 1,
        partTitle: 'Teil 1: Zuordnung von Überschriften',
        instructions: 'Lesen Sie die Überschriften a bis j und die kurzen Texte 1 bis 5. Welche Überschrift passt zu welchem Text?',
        readingPassage: `Text 1:
Immer mehr junge Berufstätige in Großstädten teilen sich nicht nur Wohnungen, sondern auch Autos. Carsharing-Dienste verzeichnen Rekordzahlen in Berlin, Hamburg und Frankfurt. Wer kein eigenes Fahrzeug besitzt, spart Versicherung, Reparaturkosten und die mühsame Parkplatzsuche.

Text 2:
Die Volkshochschule bietet ab November neue Sprachkurse speziell für Senioren an. Im Fokus stehen Alltagssituationen wie Einkaufen im Ausland, Arztbesuche und einfache Unterhaltungen auf Reisen. Vorkenntnisse sind nicht erforderlich.`,
        questions: [
          {
            id: 'tb1-q1',
            number: 1,
            questionText: 'Welche Überschrift passt zu Text 1?',
            options: [
              { id: 'tb1-q1-a', label: 'A', text: 'Günstige Mietwohnungen für Studenten' },
              { id: 'tb1-q1-b', label: 'B', text: 'Gemeinsam mobil ohne eigenes Auto' },
              { id: 'tb1-q1-c', label: 'C', text: 'Führerscheinprüfung leicht gemacht' }
            ],
            correctAnswerId: 'tb1-q1-b',
            explanation: 'Đáp án B chính xác. Text 1 nói về Carsharing (chia sẻ xe), giúp tiết kiệm tiền mua xe, bảo hiểm và chi phí sửa chữa.',
            highlightInText: 'Immer mehr junge Berufstätige in Großstädten teilen sich nicht nur Wohnungen, sondern auch Autos.'
          },
          {
            id: 'tb1-q2',
            number: 2,
            questionText: 'Welche Überschrift passt zu Text 2?',
            options: [
              { id: 'tb1-q2-a', label: 'A', text: 'Fremdsprachen lernen im Alter' },
              { id: 'tb1-q2-b', label: 'B', text: 'Gesundheitstipps für Senioren' },
              { id: 'tb1-q2-c', label: 'C', text: 'Reisen für junge Leute' }
            ],
            correctAnswerId: 'tb1-q2-a',
            explanation: 'Đáp án A đúng. Text 2 quảng bá các khóa học ngoại ngữ dành riêng cho người cao tuổi (Senioren) tại VHS.',
            highlightInText: 'Die Volkshochschule bietet ab November neue Sprachkurse speziell für Senioren an.'
          }
        ]
      }
    ]
  },

    {
    id: 'goethe-b2-test-1',
    title: 'Goethe-Zertifikat B2 - Lesen Test 1',
    theme: 'goethe',
    badge: 'B2',
    level: 'b2',
    description: 'Đề thi đọc hiểu B2 nâng cao: Bốn quan điểm về tương lai làm việc từ xa (Homeoffice) và văn hóa công sở.',
    durationMinutes: 65,
    questionsCount: 15,
    status: 'in-progress',
    progressPercentage: 40,
    answeredQuestions: 6,
    totalQuestions: 15,
    saved: false,
    targetScoreText: 'Mục tiêu: Đạt 22/30 điểm',
    parts: [
      {
        partNumber: 1,
        partTitle: 'Teil 1: Vier Stellungnahmen zum Thema Homeoffice',
        instructions: 'Lesen Sie die vier Meinungen von Fachleuten und ordnen Sie die Aussagen den Personen zu.',
        readingPassage: `Person A (Dr. Markus Weber, Soziologe):
Das Homeoffice ist zweifellos ein Segen für die Vereinbarkeit von Beruf und Familie. Der Wegfall des täglichen Pendelns schenkt Millionen Arbeitnehmern wertvolle Lebenszeit. Doch wir dürfen die Vereinsamung nicht unterschätzen. Der spontane Austausch an der Kaffeemaschine lässt sich durch keine Videokonferenz der Welt ersetzen.

Person B (Elena Rossi, HR-Direktorin):
Für unser Technologieunternehmen war die Umstellung auf Remote Work ein voller Erfolg. Wir konnten Spitzenkräfte anwerben, die nicht nach München umziehen wollten. Wichtig ist jedoch eine klare Leistungskultur basierend auf Ergebnissen statt bloßer physischer Anwesenheit.`,
        questions: [
          {
            id: 'gb2-q1',
            number: 1,
            questionText: 'Wer sieht im Wegfall des Arbeitswegs einen großen Gewinn an persönlicher Zeit?',
            options: [
              { id: 'gb2-q1-a', label: 'A', text: 'Dr. Markus Weber' },
              { id: 'gb2-q1-b', label: 'B', text: 'Elena Rossi' }
            ],
            correctAnswerId: 'gb2-q1-a',
            explanation: 'Đáp án A đúng. Dr. Markus Weber khẳng định: "Der Wegfall des täglichen Pendelns schenkt Millionen Arbeitnehmern wertvolle Lebenszeit."',
            highlightInText: 'Der Wegfall des täglichen Pendelns schenkt Millionen Arbeitnehmern wertvolle Lebenszeit.'
          },
          {
            id: 'gb2-q2',
            number: 2,
            questionText: 'Wer betont den Vorteil, Fachkräfte ohne Umzugspflicht einstellen zu können?',
            options: [
              { id: 'gb2-q2-a', label: 'A', text: 'Dr. Markus Weber' },
              { id: 'gb2-q2-b', label: 'B', text: 'Elena Rossi' }
            ],
            correctAnswerId: 'gb2-q2-b',
            explanation: 'Đáp án B đúng. Elena Rossi nói: "Wir konnten Spitzenkräfte anwerben, die nicht nach München umziehen wollten."',
            highlightInText: 'Wir konnten Spitzenkräfte anwerben, die nicht nach München umziehen wollten.'
          }
        ]
      }
    ]
  },

    {
    id: 'oesd-b1-test-1',
    title: 'ÖSD Zertifikat B1 - Lesen Test 1',
    theme: 'oesd',
    badge: 'B1',
    level: 'b1',
    description: 'Đề thi đọc hiểu chuẩn ÖSD (Áo & Thụy Sĩ) với các bài đọc và ngữ liệu mang đặc trưng ngôn ngữ Áo (Österreichisches Deutsch).',
    durationMinutes: 65,
    questionsCount: 12,
    status: 'not-started',
    saved: false,
    targetScoreText: 'Mục tiêu: Đạt 24/30 điểm',
    parts: [
      {
        partNumber: 1,
        partTitle: 'Teil 1: Kultur & Alltagsleben in Wien',
        instructions: 'Lesen Sie den Text und beantworten Sie die Fragen.',
        readingPassage: `Das Wiener Kaffeehaus: Ein zweites Wohnzimmer

Das traditionelle Wiener Kaffeehaus ist weit mehr als nur ein Ort zum Kaffeetrinken. Seit 2011 gehört die Wiener Kaffeehauskultur offiziell zum immateriellen Kulturerbe der UNESCO. Typisch für diese traditionsreichen Etablissements ist, dass man bei einer einzigen Schale Melange stundenlang verweilen, in den aufliegenden Tageszeitungen blättern oder einfach nur die Gedanken schweifen lassen kann, ohne vom Ober zum weiteren Bestellen gedrängt zu werden.`,
        questions: [
          {
            id: 'oesd-q1',
            number: 1,
            questionText: 'Warum ist die Wiener Kaffeehauskultur weltweit besonders berühmt?',
            options: [
              { id: 'oesd-q1-a', label: 'A', text: 'Weil Kaffee dort kostenlos für alle Bürger serviert wird.' },
              { id: 'oesd-q1-b', label: 'B', text: 'Weil sie UNESCO-Kulturerbe ist und Gäste stundenlang ungestört verweilen dürfen.' },
              { id: 'oesd-q1-c', label: 'C', text: 'Weil dort ausschließlich klassische Klaviermusik gespielt werden darf.' }
            ],
            correctAnswerId: 'oesd-q1-b',
            explanation: 'Đáp án B đúng. Bài viết nêu rõ đây là di sản UNESCO và khách có thể ở lại hàng giờ đọc báo mà không bị hối thúc gọi thêm món.',
            highlightInText: 'Seit 2011 gehört die Wiener Kaffeehauskultur offiziell zum immateriellen Kulturerbe der UNESCO... stundenlang verweilen... ohne gedrängt zu werden.'
          }
        ]
      }
    ]
  },

    {
    id: 'testdaf-test-1',
    title: 'TestDaF - Leseverstehen Akademisch',
    theme: 'testdaf',
    badge: 'B2',
    level: 'b2',
    description: 'Đề thi đọc hiểu học thuật TestDaF (TDN 3 - 5) dành cho học sinh chuẩn bị du học và nghiên cứu tại các trường đại học Đức.',
    durationMinutes: 60,
    questionsCount: 15,
    status: 'not-started',
    saved: false,
    targetScoreText: 'Mục tiêu: Đạt TDN 4 / TDN 5',
    parts: [
      {
        partNumber: 1,
        partTitle: 'Lesetext 1: Wissenschaft & Energiewende',
        instructions: 'Lesen Sie den wissenschaftlichen Fachtext und beantworten Sie die Fragen.',
        readingPassage: `Wasserstoff als Energieträger der Zukunft

In der Diskussion um die globale Dekarbonisierung gilt grüner Wasserstoff als Schlüsselelement. Durch Elektrolyse mit erneuerbarem Strom aus Wind- und Sonnenenergie hergestellt, lässt sich Wasserstoff emissionsfrei in der Schwerindustrie, im Flugverkehr und im Schiffsverkehr einsetzen. Die größte Herausforderung bleibt jedoch der hohe Energieverlust bei der Umwandlung sowie der Aufbau eines flächendeckenden Transportnetzes.`,
        questions: [
          {
            id: 'tdaf-q1',
            number: 1,
            questionText: 'Wie wird sogenannter „grüner Wasserstoff“ produziert?',
            options: [
              { id: 'tdaf-q1-a', label: 'A', text: 'Durch Verbrennung von Erdgas in Spezialkraftwerken.' },
              { id: 'tdaf-q1-b', label: 'B', text: 'Durch Elektrolyse mit Strom aus Wind- und Solarenergie.' },
              { id: 'tdaf-q1-c', label: 'C', text: 'Aus Biomasse durch chemische Fermentierung.' }
            ],
            correctAnswerId: 'tdaf-q1-b',
            explanation: 'Đáp án B đúng: "Durch Elektrolyse mit erneuerbarem Strom aus Wind- und Sonnenenergie hergestellt..."',
            highlightInText: 'Durch Elektrolyse mit erneuerbarem Strom aus Wind- und Sonnenenergie hergestellt'
          }
        ]
      }
    ]
  }
,
  ...INITIAL_HOEREN_EXAMS
];

export const INITIAL_VOCAB: VocabItem[] = [
  {
    id: 'v1',
    word: 'das Abitur',
    article: 'das',
    plural: 'Abiture',
    meaningVi: 'Bằng tốt nghiệp THPT tại Đức',
    exampleDe: 'Nach dem Abitur möchte er Medizin studieren.',
    exampleVi: 'Sau khi tốt nghiệp cấp 3, anh ấy muốn học ngành y.',
    level: 'B1',
    topic: 'Giáo dục (Bildung)',
    bookmarked: true
  },
  {
    id: 'v2',
    word: 'die Bewerbung',
    article: 'die',
    plural: 'Bewerbungen',
    meaningVi: 'Hồ sơ xin việc / ứng tuyển',
    exampleDe: 'Ich habe gestern drei Bewerbungen per E-Mail abgeschickt.',
    exampleVi: 'Hôm qua tôi đã gửi đi ba bộ hồ sơ xin việc qua email.',
    level: 'B1',
    topic: 'Nghề nghiệp (Beruf)',
    bookmarked: true
  },
  {
    id: 'v3',
    word: 'der Freiwilligendienst',
    article: 'der',
    plural: 'Freiwilligendienste',
    meaningVi: 'Dịch vụ tình nguyện',
    exampleDe: 'Ein Freiwilligendienst hilft jungen Menschen bei der Orientierung.',
    exampleVi: 'Một năm phục vụ tình nguyện giúp người trẻ định hướng tương lai.',
    level: 'B1',
    topic: 'Xã hội (Gesellschaft)',
    bookmarked: true
  },
  {
    id: 'v4',
    word: 'die Herausforderung',
    article: 'die',
    plural: 'Herausforderungen',
    meaningVi: 'Thử thách, thách thức',
    exampleDe: 'Die neue Arbeitsstelle ist eine große berufliche Herausforderung.',
    exampleVi: 'Vị trí công việc mới là một thử thách nghề nghiệp lớn.',
    level: 'B2',
    topic: 'Nghề nghiệp (Beruf)',
    bookmarked: true
  },
  {
    id: 'v5',
    word: 'der Pendler',
    article: 'der',
    plural: 'Pendler',
    meaningVi: 'Người đi làm xa (hàng ngày đi lại giữa nơi ở và công ty)',
    exampleDe: 'Viele Pendler nutzen den Regionalexpress nach Frankfurt.',
    exampleVi: 'Nhiều người đi làm xa sử dụng tàu vùng để đến Frankfurt.',
    level: 'B2',
    topic: 'Giao thông (Verkehr)',
    bookmarked: true
  },
  {
    id: 'v6',
    word: 'die Einladung',
    article: 'die',
    plural: 'Einladungen',
    meaningVi: 'Lời mời, thiệp mời',
    exampleDe: 'Vielen Dank für die herzliche Einladung zu deiner Feier!',
    exampleVi: 'Cảm ơn bạn rất nhiều vì lời mời nồng nhiệt tới bữa tiệc!',
    level: 'A2',
    topic: 'Đời sống (Alltag)',
    bookmarked: true
  },
  {
    id: 'v7',
    word: 'der Gutschein',
    article: 'der',
    plural: 'Gutscheine',
    meaningVi: 'Phiếu quà tặng / voucher giảm giá',
    exampleDe: 'Zum Geburtstag schenkte sie mir einen Buch-Gutschein.',
    exampleVi: 'Nhân dịp sinh nhật cô ấy tặng tôi một phiếu mua sách.',
    level: 'A2',
    topic: 'Mua sắm (Einkaufen)',
    bookmarked: true
  },
  {
    id: 'v8',
    word: 'die Unterkunft',
    article: 'die',
    plural: 'Unterkünfte',
    meaningVi: 'Chỗ ở, nơi lưu trú',
    exampleDe: 'Die Unterkunft in Berlin war zentral und sehr gemütlich.',
    exampleVi: 'Chỗ ở tại Berlin ở khu vực trung tâm và rất ấm cúng.',
    level: 'B1',
    topic: 'Du lịch (Reisen)',
    bookmarked: true
  },
  {
    id: 'v9',
    word: 'der Mietvertrag',
    article: 'der',
    plural: 'Mietverträge',
    meaningVi: 'Hợp đồng thuê nhà',
    exampleDe: 'Vor dem Einzug muss der Mietvertrag unterschrieben werden.',
    exampleVi: 'Trước khi dọn vào ở, hợp đồng thuê nhà cần phải được ký.',
    level: 'B1',
    topic: 'Nhà ở (Wohnen)',
    bookmarked: true
  },
  {
    id: 'v10',
    word: 'die Vereinbarkeit',
    article: 'die',
    plural: '-',
    meaningVi: 'Sự cân bằng, kết hợp hài hòa (ví dụ: gia đình và công việc)',
    exampleDe: 'Die Vereinbarkeit von Familie und Beruf ist ein wichtiges Thema.',
    exampleVi: 'Sự cân bằng giữa gia đình và công việc là một chủ đề quan trọng.',
    level: 'B2',
    topic: 'Xã hội (Gesellschaft)',
    bookmarked: true
  }
];

