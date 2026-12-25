export interface RegionOption {
  code: string;
  flag: string;
  ar: string;
  en: string;
  natMaleAr: string;
  natFemaleAr: string;
  natEn: string;
}

export const REGIONS: RegionOption[] = [
  { code: 'EG', flag: '🇪🇬', ar: 'مصر', en: 'Egypt', natMaleAr: 'مصري', natFemaleAr: 'مصرية', natEn: 'Egyptian' },
  { code: 'SA', flag: '🇸🇦', ar: 'السعودية', en: 'Saudi Arabia', natMaleAr: 'سعودي', natFemaleAr: 'سعودية', natEn: 'Saudi' },
  { code: 'AE', flag: '🇦🇪', ar: 'الإمارات', en: 'UAE', natMaleAr: 'إماراتي', natFemaleAr: 'إماراتية', natEn: 'Emirati' },
  { code: 'JO', flag: '🇯🇴', ar: 'الأردن', en: 'Jordan', natMaleAr: 'أردني', natFemaleAr: 'أردنية', natEn: 'Jordanian' },
  { code: 'MA', flag: '🇲🇦', ar: 'المغرب', en: 'Morocco', natMaleAr: 'مغربي', natFemaleAr: 'مغربية', natEn: 'Moroccan' },
  { code: 'DZ', flag: '🇩🇿', ar: 'الجزائر', en: 'Algeria', natMaleAr: 'جزائري', natFemaleAr: 'جزائرية', natEn: 'Algerian' },
  { code: 'TN', flag: '🇹🇳', ar: 'تونس', en: 'Tunisia', natMaleAr: 'تونسي', natFemaleAr: 'تونسية', natEn: 'Tunisian' },
  { code: 'KW', flag: '🇰🇼', ar: 'الكويت', en: 'Kuwait', natMaleAr: 'كويتي', natFemaleAr: 'كويتية', natEn: 'Kuwaiti' },
  { code: 'QA', flag: '🇶🇦', ar: 'قطر', en: 'Qatar', natMaleAr: 'قطري', natFemaleAr: 'قطرية', natEn: 'Qatari' },
  { code: 'LB', flag: '🇱🇧', ar: 'لبنان', en: 'Lebanon', natMaleAr: 'لبناني', natFemaleAr: 'لبنانية', natEn: 'Lebanese' },
  { code: 'IQ', flag: '🇮🇶', ar: 'العراق', en: 'Iraq', natMaleAr: 'عراقي', natFemaleAr: 'عراقية', natEn: 'Iraqi' },
  { code: 'PS', flag: '🇵🇸', ar: 'فلسطين', en: 'Palestine', natMaleAr: 'فلسطيني', natFemaleAr: 'فلسطينية', natEn: 'Palestinian' },
  { code: 'SY', flag: '🇸🇾', ar: 'سوريا', en: 'Syria', natMaleAr: 'سوري', natFemaleAr: 'سورية', natEn: 'Syrian' },
  { code: 'SD', flag: '🇸🇩', ar: 'السودان', en: 'Sudan', natMaleAr: 'سوداني', natFemaleAr: 'سودانية', natEn: 'Sudanese' },
  { code: 'LY', flag: '🇱🇾', ar: 'ليبيا', en: 'Libya', natMaleAr: 'ليبي', natFemaleAr: 'ليبية', natEn: 'Libyan' },
  { code: 'YE', flag: '🇾🇪', ar: 'اليمن', en: 'Yemen', natMaleAr: 'يمني', natFemaleAr: 'يمنية', natEn: 'Yemeni' },
  { code: 'OM', flag: '🇴🇲', ar: 'عُمان', en: 'Oman', natMaleAr: 'عُماني', natFemaleAr: 'عُمانية', natEn: 'Omani' },
  { code: 'BH', flag: '🇧🇭', ar: 'البحرين', en: 'Bahrain', natMaleAr: 'بحريني', natFemaleAr: 'بحرينية', natEn: 'Bahraini' },
  { code: 'TR', flag: '🇹🇷', ar: 'تركيا', en: 'Turkey', natMaleAr: 'تركي', natFemaleAr: 'تركية', natEn: 'Turkish' },
  { code: 'DE', flag: '🇩🇪', ar: 'ألمانيا', en: 'Germany', natMaleAr: 'ألماني', natFemaleAr: 'ألمانية', natEn: 'German' },
  { code: 'GB', flag: '🇬🇧', ar: 'بريطانيا', en: 'UK', natMaleAr: 'بريطاني', natFemaleAr: 'بريطانية', natEn: 'British' },
  { code: 'FR', flag: '🇫🇷', ar: 'فرنسا', en: 'France', natMaleAr: 'فرنسي', natFemaleAr: 'فرنسية', natEn: 'French' },
  { code: 'US', flag: '🇺🇸', ar: 'أمريكا', en: 'USA', natMaleAr: 'أمريكي', natFemaleAr: 'أمريكية', natEn: 'American' },
  { code: 'CA', flag: '🇨🇦', ar: 'كندا', en: 'Canada', natMaleAr: 'كندي', natFemaleAr: 'كندية', natEn: 'Canadian' },
  { code: 'JP', flag: '🇯🇵', ar: 'اليابان', en: 'Japan', natMaleAr: 'ياباني', natFemaleAr: 'يابانية', natEn: 'Japanese' },
  { code: 'GL', flag: '🌍', ar: 'دولة أخرى', en: 'Other / Global', natMaleAr: 'دولي', natFemaleAr: 'دولية', natEn: 'Global' },
];

export function getRegion(code: string): RegionOption {
  return REGIONS.find((r) => r.code === code) ?? REGIONS[REGIONS.length - 1];
}

export function getNationalityLabel(
  code: string,
  gender: 'male' | 'female' | null | undefined,
  lang: 'ar' | 'en',
): string {
  const r = getRegion(code);
  if (lang === 'en') return r.natEn;
  if (gender === 'female') return r.natFemaleAr;
  return r.natMaleAr;
}

export function getGenderLabel(
  gender: 'male' | 'female' | null | undefined,
  lang: 'ar' | 'en',
): string {
  if (gender === 'male') return lang === 'ar' ? 'ولد' : 'Male';
  if (gender === 'female') return lang === 'ar' ? 'بنت' : 'Female';
  return lang === 'ar' ? 'غير محدد' : 'Unspecified';
}

export function detectInitialRegion(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    const tzMap: Record<string, string> = {
      'Africa/Cairo': 'EG',
      'Asia/Riyadh': 'SA',
      'Asia/Dubai': 'AE',
      'Asia/Amman': 'JO',
      'Africa/Casablanca': 'MA',
      'Africa/Algiers': 'DZ',
      'Africa/Tunis': 'TN',
      'Asia/Kuwait': 'KW',
      'Asia/Qatar': 'QA',
      'Asia/Beirut': 'LB',
      'Asia/Baghdad': 'IQ',
      'Asia/Gaza': 'PS',
      'Asia/Hebron': 'PS',
      'Europe/Istanbul': 'TR',
      'Europe/Berlin': 'DE',
      'Europe/London': 'GB',
      'Europe/Paris': 'FR',
      'Asia/Tokyo': 'JP',
    };
    if (tzMap[tz]) return tzMap[tz];
    if (tz.startsWith('America/Toronto') || tz.startsWith('America/Vancouver')) return 'CA';
    if (tz.startsWith('America/')) return 'US';
    const locale = navigator.language || '';
    const parts = locale.split('-');
    if (parts.length > 1) {
      const code = parts[1].toUpperCase();
      if (REGIONS.some((r) => r.code === code)) return code;
    }
  } catch {
    // ignore
  }
  return 'EG';
}

export interface InterestOption {
  id: string;
  ar: string;
  en: string;
}

export const INTERESTS: InterestOption[] = [
  { id: 'movies', ar: 'أفلام', en: 'Movies' },
  { id: 'music', ar: 'موسيقى', en: 'Music' },
  { id: 'gaming', ar: 'ألعاب', en: 'Gaming' },
  { id: 'books', ar: 'كتب', en: 'Books' },
  { id: 'coffee', ar: 'قهوة', en: 'Coffee' },
  { id: 'travel', ar: 'سفر', en: 'Travel' },
  { id: 'tech', ar: 'تكنولوجيا', en: 'Tech' },
  { id: 'sports', ar: 'رياضة', en: 'Sports' },
  { id: 'art', ar: 'فن', en: 'Art' },
  { id: 'night', ar: 'سهر', en: 'Night Owl' },
];

export interface WyrPrompt {
  aAr: string;
  bAr: string;
  aEn: string;
  bEn: string;
}

export const WYR_PROMPTS: WyrPrompt[] = [
  {
    aAr: 'تعيش في الماضي قبل 100 سنة',
    bAr: 'تعيش في المستقبل بعد 100 سنة',
    aEn: 'Live 100 years in the past',
    bEn: 'Live 100 years in the future',
  },
  {
    aAr: 'تتكلم كل لغات العالم بطلاقة',
    bAr: 'تفهم لغة الحيوانات كلها',
    aEn: 'Speak every human language fluently',
    bEn: 'Understand every animal',
  },
  {
    aAr: 'تسافر مجاناً لأي بلد مرة في السنة',
    bAr: 'تشتغل من البيت طول عمرك',
    aEn: 'Travel anywhere free once a year',
    bEn: 'Work from home forever',
  },
  {
    aAr: 'تقرأ أفكار الناس لمدة يوم',
    bAr: 'تختفي عن الأنظار لمدة يوم',
    aEn: 'Read minds for one day',
    bEn: 'Be invisible for one day',
  },
  {
    aAr: 'قهوة صباحية في مكان هادئ',
    bAr: 'خروجة ليلية وسط المدينة',
    aEn: 'Quiet morning coffee',
    bEn: 'Late-night city walk',
  },
  {
    aAr: 'تشوف فيلم رهيب لأول مرة تاني',
    bAr: 'تسمع ألبومك المفضل لأول مرة تاني',
    aEn: 'Rewatch your favorite movie for the first time',
    bEn: 'Hear your favorite album for the first time',
  },
  {
    aAr: 'تعيش جنب البحر طول العمر',
    bAr: 'تعيش وسط الجبال والغابات',
    aEn: 'Live by the ocean forever',
    bEn: 'Live in the quiet mountains',
  },
  {
    aAr: 'تستغنى عن السوشيال ميديا سنة',
    bAr: 'تستغنى عن السكر سنة',
    aEn: 'Quit social media for a year',
    bEn: 'Quit sugar for a year',
  },
  {
    aAr: 'صديق واحد قريب جداً',
    bAr: 'عشرين معرفة سطحية',
    aEn: 'One deeply close friend',
    bEn: 'Twenty casual friends',
  },
  {
    aAr: 'تعرف كل أسرار الفضاء',
    bAr: 'تعرف كل أسرار أعماق المحيط',
    aEn: 'Know every secret of space',
    bEn: 'Know every secret of the ocean',
  },
];

export interface HotTakePrompt {
  ar: string;
  en: string;
}

export const HOT_TAKES: HotTakePrompt[] = [
  {
    ar: 'الكتب الورقية أحلى بكتير من القراءة على الموبايل مهما كانت أسهل.',
    en: 'Paper books are always better than reading on a screen.',
  },
  {
    ar: 'الشتاء والمطر أحسن من الصيف والبحر بلا منازع.',
    en: 'Winter and rain beat summer and the beach effortlessly.',
  },
  {
    ar: 'أحياناً الكلام مع شخص غريب بيكون أصدق من الكلام مع القريبين.',
    en: 'Sometimes talking to a stranger feels more honest than talking to someone close.',
  },
  {
    ar: 'البيتزا بالأناناس جريمة لا تُغتفر.',
    en: 'Pineapple on pizza is completely unacceptable.',
  },
  {
    ar: 'الرسائل الصوتية الأطول من دقيقة محتاجة استئذان قبل ما تتبعت.',
    en: 'Voice notes longer than one minute should require permission first.',
  },
  {
    ar: 'الأفلام القديمة فيها روح مش موجودة في أغلب أفلام دلوقتي.',
    en: 'Older movies have a soul most modern releases miss.',
  },
  {
    ar: 'السفر لوحدك مرة في حياتك لازم كل شخص يجربه.',
    en: 'Everyone should take at least one solo trip in their life.',
  },
  {
    ar: 'الصمت المريح مع شخص أفضل من الكلام لمجرد ملء الوقت.',
    en: 'Comfortable silence is better than forced small talk.',
  },
  {
    ar: 'الشاي بالنعناع ينافس القهوة في تعديل المزاج.',
    en: 'Mint tea rivals coffee when it comes to fixing your mood.',
  },
  {
    ar: 'نهايات المسلسلات المفتوحة غالباً بتبوظ العمل.',
    en: 'Open-ended TV finales usually ruin a good show.',
  },
];

export interface EmojiPuzzle {
  emojis: string;
  answerAr: string;
  answerEn: string;
  aliases: string[];
  hintAr: string;
  hintEn: string;
}

export const EMOJI_PUZZLES: EmojiPuzzle[] = [
  {
    emojis: '🚢❄️🧊💔',
    answerAr: 'تايتانيك',
    answerEn: 'Titanic',
    aliases: ['تايتانيك', 'تيتانيك', 'titanic'],
    hintAr: 'فيلم رومانسي شهير في عرض البحر',
    hintEn: 'Famous romantic ship movie',
  },
  {
    emojis: '🦁👑🌅',
    answerAr: 'الأسد الملك',
    answerEn: 'The Lion King',
    aliases: ['الاسد الملك', 'الأسد الملك', 'lion king', 'the lion king', 'سيمبا', 'simba'],
    hintAr: 'فيلم أنيميشن كلاسيكي في أفريقيا',
    hintEn: 'Classic animated Disney movie',
  },
  {
    emojis: '🕷️🧑🕸️🏙️',
    answerAr: 'سبايدرمان',
    answerEn: 'Spider-Man',
    aliases: ['سبايدرمان', 'سبايدر مان', 'الرجل العنكبوت', 'spiderman', 'spider-man', 'spider man'],
    hintAr: 'بطل خارق في نيويورك',
    hintEn: 'Web-slinging New York hero',
  },
  {
    emojis: '☕🌧️📖',
    answerAr: 'يوم ممطر',
    answerEn: 'Rainy Day',
    aliases: ['يوم ممطر', 'مطر وقهوة', 'قراءة في المطر', 'rainy day', 'rainy'],
    hintAr: 'أجواء شتوية دافئة مع كتاب',
    hintEn: 'Cozy weather vibe',
  },
  {
    emojis: '🐫🏜️🔺🔺🔺',
    answerAr: 'الأهرامات',
    answerEn: 'Pyramids',
    aliases: ['الاهرامات', 'الأهرامات', 'اهرامات', 'مصر', 'pyramids', 'giza', 'egypt'],
    hintAr: 'معلم أثري عريق في الجيزة',
    hintEn: 'Ancient wonder in Egypt',
  },
  {
    emojis: '⚡👓🪄🏰',
    answerAr: 'هاري بوتر',
    answerEn: 'Harry Potter',
    aliases: ['هاري بوتر', 'هارى بوتر', 'harry potter', 'hogwarts'],
    hintAr: 'سلسلة أفلام وكتب عن مدرسة السحر',
    hintEn: 'Young wizard story',
  },
  {
    emojis: '🦇🌃🃏',
    answerAr: 'باتمان',
    answerEn: 'Batman',
    aliases: ['باتمان', 'الرجل الوطواط', 'batman', 'dark knight'],
    hintAr: 'بطل ليلي يواجه الجوكر',
    hintEn: 'Nighttime Gotham vigilante',
  },
  {
    emojis: '🍝🇮🇹🍕',
    answerAr: 'إيطاليا',
    answerEn: 'Italy',
    aliases: ['ايطاليا', 'إيطاليا', 'italy', 'rome', 'روما'],
    hintAr: 'بلد أوروبية مشهورة بالأكل',
    hintEn: 'Famous European food destination',
  },
  {
    emojis: '🌙✨🎉🕌',
    answerAr: 'رمضان',
    answerEn: 'Ramadan',
    aliases: ['رمضان', 'العيد', 'ramadan', 'eid'],
    hintAr: 'شهر كريم وأجواء ليلية جميلة',
    hintEn: 'Holy month of lanterns and gatherings',
  },
  {
    emojis: '🎸🎤🎶🔥',
    answerAr: 'حفلة موسيقية',
    answerEn: 'Concert',
    aliases: ['حفلة', 'حفلة موسيقية', 'كونسرت', 'concert', 'music festival', 'مهرجان'],
    hintAr: 'حدث مباشر لعشاق الموسيقى',
    hintEn: 'Live music event',
  },
];

export interface IcebreakerPrompt {
  ar: string;
  en: string;
}

export const ICEBREAKERS: IcebreakerPrompt[] = [
  {
    ar: 'إيه أكتر تفصيلة صغيرة بتخلي يومك يبقى حلو فجأة؟',
    en: 'What small detail instantly makes your day better?',
  },
  {
    ar: 'لو عندك تذكرة سفر دلوقتي لأي مكان في العالم، هتختار فين؟',
    en: 'If you had a free ticket anywhere right now, where would you go?',
  },
  {
    ar: 'إيه آخر حاجة ضحكت عليها من قلبك؟',
    en: 'What was the last thing that made you genuinely laugh?',
  },
  {
    ar: 'أغنية أو فيلم مش بتزهق منه مهما عدته؟',
    en: 'A song or movie you never get tired of repeating?',
  },
  {
    ar: 'إنت شخص صبحي بتصحى بدري ولا بتحب سهر الليل؟',
    en: 'Are you an early morning person or a late-night thinker?',
  },
  {
    ar: 'لو تقدر تتعلم مهارة جديدة في ساعة واحدة بس، هتكون إيه؟',
    en: 'If you could master one skill in an hour, what would it be?',
  },
  {
    ar: 'إيه النصيحة اللي كنت تتمنى تسمعها قبل خمس سنين؟',
    en: 'What advice do you wish you heard five years ago?',
  },
  {
    ar: 'وجبة لو أكلتها كل يوم مش هتشتكي؟',
    en: 'One meal you could eat every day without complaining?',
  },
];
