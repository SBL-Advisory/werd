/**
 * Arabic names, by GeoNames id, for cities where GeoNames has none or a wrong one:
 * the cities of Arab countries, the capitals of the world and a few others. Both
 * tables are kept by hand. A name nobody is sure of stays out, and the city then
 * shows its English name.
 */

/** Read against the English name and the place. These win over the GeoNames name. */
export const REVIEWED_NAMES: Readonly<Record<number, string>> = {
  314830: 'غازي عنتاب', // Gaziantep, TR
  3492908: 'سانتو دومينغو', // Santo Domingo, DO
  379252: 'الخرطوم', // Khartoum, SD
  2422465: 'كوناكري', // Conakry, GN
  292672: 'الشارقة', // Sharjah city, AE
  2347283: 'مدينة بنين', // Benin City, NG
  2538475: 'الرباط', // Rabat, MA
  1526273: 'أستانا', // Astana, KZ
  99532: 'البصرة', // Basra, IQ
  109223: 'المدينة المنورة', // Medina, SA
  250441: 'عمّان', // Amman, JO
  379251: 'الخرطوم بحري', // Bahri, SD
  3489854: 'كينغستون', // Kingston, JM
  6611854: 'نايبيداو', // Nay Pyi Taw, MM
  2389853: 'بانغي', // Bangui, CF
  250090: 'الزرقاء', // Zarqa, JO
  173576: 'اللاذقية', // Latakia, SY
  359796: 'السويس', // Suez, EG
  4140963: 'واشنطن', // Washington D.C., US
  1221874: 'دوشنبه', // Dushanbe, TJ
  360761: 'المنصورة', // Mansoura, EG
  360890: 'الخصوص', // Al Khuşūş, EG
  57289: 'هرجيسا', // Hargeisa, SO
  288967: 'السيب', // Seeb, OM
  361055: 'الإسماعيلية', // Ismailia, EG
  3703443: 'مدينة بنما', // Panama City, PA
  379003: 'الأبيض', // Al-Ubayyid, SD
  13631407: 'أبو الخصيب', // Abū al-Kahṣīb, IQ
  371760: 'كوستي', // Kūstī, SD
  99608: 'العمارة', // Amarah, IQ
  2500017: 'الجلفة', // Djelfa, DZ
  3378644: 'جورجتاون', // Georgetown, GY
  2542051: 'المحمدية', // Mohammedia, MA
  2219905: 'الخمس', // Al Khums, LY
  10920963: 'سلا الجديدة', // Salé Al Jadida, MA
  13512674: 'لوسيل', // Lusail, QA
  10374934: 'أيت ملول', // Ait Melloul, MA
  2497411: 'الوادي', // El Oued, DZ
  101732: 'عنيزة', // Unaizah, SA
  2552615: 'دار بوعزة', // Dar Bouazza, MA
  361179: 'الحوامدية', // Al Ḩawāmidīyah, EG
  935264: 'سان دوني', // Saint-Denis, RE
  98530: 'السماوة', // Samawah, IQ
  10303650: 'سميل', // Simele, IQ
  2556272: 'برشيد', // Berrechid, MA
  358600: 'ناصر', // Būsh, EG
  267008: 'صور', // Tyre, LB
  379302: 'الجنينة', // El Geneina Fort, SD
  347907: 'سنورس', // Sinnūris, EG
  2219701: 'العجيلات', // Al Ajaylat, LY
  98156: 'بحركة', // Baḥarkah, IQ
  2473164: 'سيدي حسين', // Sīdī Ḥusayn, TN
  89055: 'البيضاء', // Al Bayda', LY
  2467243: 'ساقية الدائر', // Sakiet ed Daier, TN
  2483668: 'غليزان', // Relizane, DZ
  11204413: 'المروج', // El Mourouj, TN
  90026: 'طوز خورماتو', // Tuz Khurmatu District, IQ
  278913: 'النبطية', // Nabatiye et Tahta, LB
  2554006: 'بوسكورة', // Bouskoura, MA
  2548830: 'الفقيه بن صالح', // Al Fqih Ben Çalah, MA
  387345: 'أبو غرق', // Abu Gharaq, IQ
  89824: 'أم قصر', // Umm Qaşr, IQ
  2210554: 'سرت', // Sirte, LY
  445694: 'عقرة', // 'Ākra, IQ
  2549979: 'قلعة السراغنة', // El Kelaa des Srarhna, MA
  1282027: 'ماليه', // Malé, MV
  99226: 'الإسكندرية', // Nāḩiyat al Iskandarīyah, IQ
  2467242: 'ساقية الزيت', // Sakiet ez Zit, TN
  2556018: 'ابن جرير', // Ben Guerir, MA
  273140: 'جونية', // Jounieh, LB
  12718669: 'ويسلان', // Ouislane, MA
  2468353: 'قفصة', // Gafsa, TN
  7870240: 'رواد', // Rawad, TN
  10375044: 'القليعة', // Lqoliaa, MA
  2473626: 'الكرم', // Le Kram, TN
  172374: 'الطبقة', // Al-Tabqa, SY
  2472431: 'بنقردان', // Ben Gardane, TN
  362865: 'أبو النمرس', // Abū an Numrus, EG
  2498543: 'البيض', // El Bayadh, DZ
  88903: 'المرج', // Al Marj, LY
  13118447: 'مدينة محمد بن زايد', // Mohammed Bin Zayed City, AE
  13132712: 'التضامن', // Ettadhamen, TN
  12640357: 'الخارجة', // Al-Khārijah, EG
  2533191: 'سيدي قاسم', // Sidi Kacem, MA
  13132711: 'دوار هيشر', // Douar Hicher, TN
  248370: 'مادبا', // Madaba, JO
  2478216: 'تمنراست', // Tamanghasset, DZ
  2540850: 'ورزازات', // Ouarzazate, MA
  12718688: 'سوق الأربعاء', // Souk El Arbaa, MA
  12495725: 'بارق', // Bariq, SA
  355420: 'إطسا', // Iţsā, EG
  12718676: 'الهراويين', // Lahraouyine, MA
  99169: 'الخالص', // Khāliş, IQ
  355595: 'إهناسيا المدينة', // Ihnāsyā al Madīnah, EG
  2560841: 'عين حرودة', // Aïn Harrouda, MA
  172082: 'أعزاز', // Azaz, SY
  2475860: 'تيسمسيلت', // Tissemsilt, DZ
  101313: 'طريف', // Ţurayf, SA
  2532412: 'سوق السبت أولاد النمة', // Souq Sebt Oulad Nemma, MA
  104828: 'مدينة الملك فيصل العسكرية', // King Faisal Military City, SA
  426272: 'غيتيغا', // Gitega, BI
  11204500: 'علي منجلي', // Ali Mendjeli, DZ
  355596: 'إهناسيا الخضراء', // Ihnāsīyah, EG
  2555882: 'بني أنصار', // Beni Enzar, MA
  2542898: 'المضيق', // Mdiq, MA
  2536074: 'سيدي بنور', // Sidi Bennour, MA
  12326384: 'الطاهير', // District of Taher, DZ
  400769: 'لاس عانود', // Las Anod, SO
  351434: 'نجع حمادي', // Nag Hammâdi, EG
  13132710: 'المنيهلة', // Mnihla, TN
  2491050: 'الأربعاء', // Larbaâ, DZ
  2595352: 'لكصر', // Ksar, MR
  174448: 'البوكمال', // Ālbū Kamāl, SY
  2219356: 'السواني', // As Sawānī, LY
  284375: 'بيتار عيليت', // Beitar Illit, PS
  2504099: 'البرواقية', // Berrouaghia, DZ
  353828: 'كوم حمادة', // Kawm Ḩamādah, EG
  13132452: 'أردمتا', // 'Ārdamatā, SD
  10375207: 'الدراركة', // My Drarga, MA
  2485582: 'وادي رهيو', // Oued Rhiou, DZ
  372773: 'كاس', // Kas, SD
  109380: 'الخفجي', // Al Khafjī, SA
  921815: 'مامودزو', // Mamoudzou, YT
  173480: 'الميادين', // Al Mayādīn, SY
  2494065: 'حاسي بونيف', // Assi Bou Nif, DZ
  13118438: 'الصجعة', // Al Sajaah, AE
  166833: 'معضمية الشام', // Muadamiyat al-Sham, SY
  2542013: 'العروي', // Al Aaroui, MA
  71334: 'صعدة', // Sa'dah, YE
  3576022: 'سانت جونز', // St John's, AG
  2497269: 'النجمة', // En Nedjma, DZ
  12718663: 'أبي الجعد', // Bejaâd, MA
  10797349: 'سيدي الطيبي', // Sidi Taibi, MA
  358769: 'بركة السبع', // Birkat as Sab‘, EG
  92430: 'الحمدانية', // Al-Hamdaniya District, IQ
  13680586: 'شيلادزي', // Shelādiz, IQ
  96833: 'خبات', // Xebat, IQ
  13132453: 'شعيرية', // Sh'īarīah, SD
  11009418: 'تفرغ زينة', // Tevragh Zeina, MR
  286293: 'سفالة سمائل', // Sufālat Samā’il, OM
  346201: 'الزعفرانة', // Zaafarana, EG
  2545069: 'مريرت', // Mrirt, MA
  2499193: 'الدويرة', // Douéra, DZ
  359849: 'السنطة', // As Sanţah, EG
  2218840: 'بني وليد', // Bani Walid, LY
  12640239: 'سيدي عمار', // Sidi Amar, DZ
  2556657: 'أزمور', // Azemmour, MA
  2503641: 'برج منايل', // Bordj Menaïel, DZ
  9253107: 'ديرلوك', // Derelok Devera Niheliya, IQ
  2473481: 'القلعة الصغرى', // Kalaa Srira, TN
  2503468: 'بوعرفة', // Boû Arfa, DZ
  2532394: 'سوق أربعاء الغرب', // Souq Larb’a al Gharb, MA
  2473835: 'العين', // El Ain, TN
  97417: 'جمجمال', // Jamjamāl, IQ
  5213681: 'ستيت كوليج', // State College, US
  2471637: 'دار شعبان', // Dar Chabanne, TN
  365641: 'تلس', // Tullus, SD
  2464861: 'طبلبة', // Teboulba, TN
  2477528: 'تازولت', // Tazoult-Lambese, DZ
  102985: 'رحيمة', // Raḩīmah, SA
  291696: 'خورفكان', // Khor'fakkan, AE
  2553751: 'بوزنيقة', // Bouznika, MA
  2110257: 'تاراوا', // Tarawa, KI
  12718675: 'حد السوالم', // Had Soualem, MA
  2550898: 'إمزورن', // Imzouren, MA
  3174051: 'مانتوفا', // Mantua, IT
  2473517: 'المتلوي', // Metlaoui, TN
  348548: 'سيدي براني', // Sīdī Barānī, EG
  76154: 'ذي السفال', // Dhī as Sufāl, YE
  2508295: 'عين آزال', // ’Aïn Azel, DZ
  281146: 'بيت حانون', // Beit Hanoun, PS
  2508174: 'عين البية', // Aïn el Bya, DZ
  2489922: 'مداوروش', // M’Daourouch, DZ
  2556076: 'ابن أحمد', // Ben Ahmed, MA
  2135171: 'بورت فيلا', // Port Vila, VU
  2527271: 'تيط مليل', // Tit Mellil, MA
  281818: 'شعفاط', // Shu‘fāţ, PS
  2586370: 'الزهراء', // Ez Zahra, TN
  2508010: 'عين مران', // ’Aïn Merane, DZ
  2542866: 'مشرع بلقصيري', // Mechraa Bel Ksiri, MA
  161154: 'بيهارامولو', // Biharamulo, TZ
  2557055: 'أصيلة', // Asilah, MA
  2532171: 'تابونت', // Tabount, MA
  62691: 'عيرجابو', // Erigavo, SO
  12718681: 'العطاوية', // Laâttaouia, MA
  2498614: 'الحروش', // El Arrouch, DZ
  12718684: 'سيدي سليمان شراعة', // Sidi Slimane Echcharaa, MA
  2993458: 'موناكو', // Monaco, MC
  361405: 'البصيلية بحري', // Al Başalīyah Baḩrī, EG
  362028: 'أبو صوير المحطة', // Abu Suweir-el-Mahatta, EG
  2469088: 'ماطر', // Mateur, TN
  433441: 'بني سويف الجديدة', // Banī Suwayf al Jadīdah, EG
  2508184: 'عين الإبل', // ’Aïn el Bell, DZ
  6692494: 'برج السدرية', // Borj Cedria, TN
  2467732: 'رأس الجبل', // Rass el Djebel, TN
  2555157: 'بوعرفة', // Bouarfa, MA
  2532421: 'جرف الملحة', // Souk et Tnine Jorf el Mellah, MA
  2542768: 'المهدية', // Mehdya, MA
  12640363: 'الروضة', // Ar-Rawḍah, EG
  354076: 'كفر شكر', // Kafr Shukr, EG
  99434: 'غماس', // Nahiyat Ghammas, IQ
  347422: 'الطود', // Ţūd, EG
  13631408: 'حوطة بني تميم', // Ḥawṭah Banī Tamīm, SA
  13132450: 'الفاو', // Al-Fāw, SD
  2531480: 'تاهلة', // Tahla, MA
  104716: 'ليلى', // Laylá, SA
  170959: 'داعل', // Dā‘il, SY
  163270: 'طيبة الإمام', // Ţayyibat al Imām, SY
  13118928: 'بني سويف الجديدة', // New Bani Sewif City, EG
  2484891: 'أولاد هداج', // Ouled Haddaj, DZ
  370838: 'مايرنو', // Maiurno, SD
  11025266: 'سبع عيون', // Sabaa Aiyoun, MA
  109306: 'الخرمة', // Al Khurmah, SA
  2538059: 'الريش', // Rich, MA
  421600: 'بدر', // Badr, EG
  2526359: 'زاوية الشيخ', // Zawyat ech Cheïkh, MA
  12718653: 'كرو', // Guerou, MR
  2535530: 'بوقنادل', // Bouknadel, MA
  289716: 'معيذر روضة راشد', // Mu‘aydhir Rawḑat Rāshid, QA
  12718687: 'عين عتيق', // Aïn Attig, MA
  8504943: 'تامنصورت', // Tamansourt, MA
  98012: 'بنجوين', // Baynjiwayn, IQ
  6765385: 'عنة', // ‘Anah, IQ
  13132451: 'القطينة', // Al-Quṭaynah, SD
  2496643: 'فيض البطمة', // Feidh el Botma, DZ
  173230: 'عامودا', // ‘Āmūdā, SY
  2553382: 'الشماعية', // Echemmaia Est, MA
  2540180: 'أولاد برحيل', // Oulad Barhil, MA
  2555342: 'البئر الجديد', // Bir Jdid, MA
  372386: 'كنانة', // Kināna, SD
  2496681: 'فرجيوة', // Fedj M’Zala, DZ
  12640238: 'معاتقة', // Maâtkas, DZ
  2540207: 'أولاد عياد', // Oulad Ayad, MA
  2541210: 'النواصر', // Zawyat an Nwaçer, MA
  164328: 'الشيخ مسكين', // Shaykh Miskīn, SY
  2488202: 'ملوزة', // Melouza, DZ
  2218983: 'الزهراء', // Az Zahrā’, LY
  6871926: 'العلم', // Al-'Alam, IQ
  284572: 'عطروت', // ‘Aţārūt, PS
  13132448: 'الدندر', // Ad-Dindar, SD
  2113779: 'ماجورو', // Majuro, MH
  287832: 'إبراء', // Ibra', OM
  2480198: 'سيدي مروان', // Sidi Mérouane, DZ
  102744: 'رماح', // Rumāḩ, SA
  347863: 'سيوة', // Sīwah, EG
  2542826: 'مديونة', // Mediouna, MA
  12718664: 'مولاي علي الشريف', // Moulay Ali Cherif, MA
  2509031: 'أبو الحسن', // Abou el Hassan, DZ
  12640381: 'يوسف الصديق', // Yūsuf aṣ-Ṣiddīq, EG
  90353: 'تلكيف', // Tallkayf, IQ
  2571932: 'أزلا', // Azla, MA
  91772: 'سفوان', // Şafwān, IQ
  2380066: 'العيون', // El ’Ayoûn, MR
  2550419: 'الكارة', // El Gara, MA
  248923: 'عزرا', // ‘Izrā, JO
  2546128: 'إمنتانوت', // Imi-n-Tanout, MA
  374866: 'غبيش', // Ghubaysh, SD
  98589: 'الشنافية', // Nāḩiyat ash Shināfīyah, IQ
  2533182: 'سيدي رحال', // Sidi Rahal, MA
  434418: 'الناصرية', // An Nāşirīyah, EG
  4032402: 'نوكو ألوفا', // Nuku'alofa, TO
  2538401: 'رأس الماء', // Ras el Ma, MA
  12493849: 'الجزيرة أبا', // Al Jazeera Aba, SD
  2558428: 'المنصورية', // El Mansouria, MA
  6946409: 'الكرك', // Karak, JO
  99439: 'الفهود', // Nāḩiyat al Fuhūd, IQ
  75618: 'غيل باوزير', // Ghayl Bā Wazīr, YE
  13132449: 'الفشقة', // Al-Fashaqah, SD
  2550547: 'البروج', // Al Brouj, MA
  2546028: 'إيموزار كندر', // Imouzzer Kandar, MA
  2551147: 'تولال', // Douar Toulal, MA
  2219591: 'الناصرية', // An Nāşirīyah, LY
  2544821: 'قرية با محمد', // Karia Ba Mohamed, MA
  2538027: 'الريصاني', // Reçani, MA
  364621: 'أم شوكة', // Umm Shawkah, SD
  2537610: 'سبت جزولة', // Sebt Gzoula, MA
  2487852: 'المرسى الكبير', // Mers el Kebir, DZ
  10958491: 'بني بوعياش', // Bni Bouayach, MA
  2558436: 'بني يخلف', // Beni Yakhlef, MA
  220782: 'تاجورة', // Tadjoura, DJ
  13118437: 'حلوان', // Halwan, AE
  110059: 'العقيق', // Al ‘Aqīq, SA
  379630: 'الباوقة', // El Bauga, SD
  2557019: 'أسني', // Asni, MA
  288902: 'بدية', // Badīyah, OM
  12718680: 'المشور القصبة', // Méchouar-Kasba, MA
  2473420: 'الوردانين', // Ouardenine, TN
  2596460: 'رباط الخير', // Ribat Al Khayr, MA
  246314: 'أم السماق', // Umm as Summāq, JO
  2530704: 'تملالت', // Tamallalt, MA
  2538573: 'أوطاط الحاج', // Outat Oulad Al Haj, MA
  2560922: 'عين بني مطهر', // Aïn Beni Mathar, MA
  12640359: 'المنيا الجديدة', // Al-Minyā al-Jadīdah, EG
  12718686: 'مرس الخير', // Mers El Kheir, MA
  11204573: 'الزهور', // Ezzouhour, TN
  379406: 'الهلالية', // Al Hilāliyya, SD
  2536392: 'سيدي علال البحراوي', // Sidi Allal El Bahraoui, MA
  2543667: 'لالة ميمونة', // Lalla Mimouna, MA
  2554281: 'بومية', // Boumia, MA
  78751: 'المخا', // Mocha, YE
  2550162: 'الهرهورة', // El Harhoura, MA
  12687308: 'وادي عتبة', // Wādī 'Utbah, LY
  2503075: 'بوحجار', // Bou Hadjar, DZ
  109059: 'المنيزلة', // Al Munayzilah, SA
  360159: 'الرديسية قبلي', // Ar Radīsīyah Qiblī, EG
  13132708: 'بنبلة المنارة', // Bembla et Mnara, TN
  2558052: 'أمزميز', // Amizmiz, MA
  361394: 'الباويطي', // Al Bawīţī, EG
  2558844: 'أيت إيعزة', // Ait Yazza, MA
  2555504: 'بن الطيب', // Ben Taieb, MA
  2554594: 'بويزكارن', // Bou Izakarn, MA
  250267: 'غور الصافي', // As Safi, JO
  380151: 'الدندر', // Ad Dindar, SD
  2219736: 'القواسم', // Al Qawāsim, LY
  2219471: 'الرياينة', // Ar Rayāyinah, LY
  3579925: 'سانت جورجز', // St. George's, GD
  2081986: 'باليكير', // Palikir, FM
  2110394: 'فونافوتي', // Funafuti, TV
  3042030: 'فادوز', // Vaduz, LI
  6691831: 'مدينة الفاتيكان', // Vatican City, VA
  8063361: 'نجيرولمود', // Ngerulmud, PW
};

/**
 * Arabic labels from Wikidata (CC0), matched by GeoNames id (property P1566), without
 * words such as "governorate" that belong to the area and not to the city. Used only
 * where GeoNames has no Arabic name. Read on 2026-12-30 from https://query.wikidata.org:
 *
 *   SELECT ?g ?ar WHERE { VALUES ?g { "101760" "360890" } ?item wdt:P1566 ?g .
 *     ?item rdfs:label ?ar . FILTER(LANG(?ar) = "ar") }
 */
export const WIKIDATA_NAMES: Readonly<Record<number, string>> = {
  101760: 'سلطانة', // Sulţānah, SA
  353802: 'كوم أمبو', // Kom Ombo, EG
  353219: 'مدينة السادس من أكتوبر', // 6th of October City, EG
  2529013: 'تمارة', // Temara, MA
  364103: 'ود مدني', // Wad Madani, SD
  89570: 'زاخو', // Zaxo, IQ
  60149: 'الدبير', // El Dibir, SO
  355628: 'إدكو', // Idkū, EG
  287830: 'عبري', // Ibri, OM
  2498392: 'العلمة', // El Eulma, DZ
  2558470: 'الخميسات', // Khemisset, MA
  2545957: 'إنزكان', // Inezgane, MA
  286647: 'صحم', // Saham, OM
  2544001: 'القصر الكبير', // Ksar El Kebir, MA
  379149: 'المناقل', // Al Manāqil, SD
  63400: 'عابدواق', // Cabudwaaq, SO
  2508287: 'عين البيضاء', // Aïn Beïda, DZ
  2530048: 'تاوريرت', // Taourirt, MA
  286282: 'صحار', // Sohar, OM
  2532945: 'سيدي سليمان', // Sidi Slimane, MA
  2213618: 'قصر بن غشير', // Qaşr Bin Ghashīr, LY
  2210394: 'تاجوراء', // Tājūrā’, LY
  2548489: 'جرسيف', // Guercif, MA
  2539134: 'أولاد تايمة', // Oulad Teïma, MA
  2487772: 'مسعد', // Messaad, DZ
  2528659: 'تيفلت', // Tiflet, MA
  2508737: 'أفلو', // Aflou, DZ
  2473540: 'المرسى', // La Marsa, TN
  2504622: 'بني مراد', // Beni Mered, DZ
  361473: 'البدرشين', // Al Badrashayn, EG
  2497849: 'الخروب', // El Khroub, DZ
  2490584: 'مغنية', // Maghnia, DZ
  2537545: 'صفرو', // Sefrou, MA
  380129: 'الدويم', // Ed Dueim, SD
  110325: 'الدوادمي', // Ad Dawādimī, SA
  101554: 'تاروت', // Tārūt, SA
  2548818: 'الفنيدق', // Fnidek, MA
  2494610: 'حامة بوزيان', // Hamma Bouziane, DZ
  356000: 'حوش عيسى', // Ḩawsh ‘Īsá, EG
  360928: 'الخانكة', // Al Khānkah, EG
  2482886: 'الرويسات', // Rouissat, DZ
  447022: 'حاجياوة', // Hajiawa, IQ
  56055: 'كامبوني', // Kaambooni, SO
  2494073: 'حاسي بحبح', // Hassi Bahbah, DZ
  352679: 'مشتول السوق', // Mashtūl as Sūq, EG
  358970: 'بسيون', // Basyūn, EG
  2526488: 'اليوسفية', // Youssoufia, MA
  347542: 'طامية', // Ţāmiyah, EG
  103035: 'رابغ', // Rābigh, SA
  109253: 'الليث', // Al Līth, SA
  353223: 'مدينة السادات', // Madīnat as Sādāt, EG
  286245: 'صور', // Sur, OM
  2479247: 'السوقر', // Sougueur, DZ
  2542987: 'مرتيل', // Martil, MA
  2503874: 'بئر الجير', // Bir el Djir, DZ
  362882: 'أبو المطامير', // Abū al Maţāmīr, EG
  2481246: 'سيدي عيسى', // Sidi Aïssa, DZ
  2473499: 'المحمدية', // La Mohammedia, TN
  2504072: 'البسباس', // Besbes, DZ
  2501404: 'الشريعة', // Cheria, DZ
  2464168: 'وادي الليل', // Oued Lill, TN
  2467920: 'قربة', // Korba, TN
  377108: 'برام', // Burām, SD
  65785: 'أفجوي', // Afgooye, SO
  2508002: 'عين مليلة', // Aïn M’Lila, DZ
  2562055: 'الصخيرات', // Skhirate, MA
  2540810: 'وزان', // Ouezzane, MA
  2489865: 'المشرية', // Mecheria, DZ
  2467246: 'صقانس', // Skanes, TN
  2473483: 'القلعة الكبرى', // Kelaa Kebira, TN
  2473496: 'المكنين', // Moknine, TN
  2487293: 'المحمدية', // Mohammadia, DZ
  2555519: 'بن سليمان', // Benslimane, MA
  358388: 'دراو', // Darāw, EG
  2491578: 'القليعة', // Kolea, DZ
  2479609: 'سيق', // Sig, DZ
  2542227: 'ميدلت', // Midelt, MA
  2498954: 'الشطية', // Ech Chettia, DZ
  2491323: 'قصر البخاري', // Ksar el Boukhari, DZ
  376450: 'الدلنج', // Dilling, SD
  2495524: 'القرارة', // Guerara, DZ
  360464: 'الواسطى', // Al Wāsiţah, EG
  2503181: 'بوفاريك', // Boufarik, DZ
  2507877: 'عين التوتة', // Aïn Touta, DZ
  2468106: 'قصر هلال', // Ksar Hellal, TN
  2499055: 'الذرعان', // Drean, DZ
  2483757: 'الرغاية', // Reghaïa, DZ
  2501541: 'شلغوم العيد', // Chelghoum el Aïd, DZ
  2560939: 'عين العودة', // Ain El Aouda, MA
  347236: 'طوخ', // Toukh, EG
  2210221: 'ترهونة', // Tarhuna, LY
  2490183: 'المنصورة', // Mansoûra, DZ
  2552292: 'الدروة', // Deroua, MA
  52867: 'قوريولي', // Qoryooley, SO
  2544720: 'قصبة تادلة', // Kasba Tadla, MA
  2491335: 'قصر الشلالة', // Ksar Chellala, DZ
  2507979: 'عين ولمان', // Aïn Oulmene, DZ
  290680: 'طريف', // Ţarīf Kalbā, AE
  2475612: 'طولقة', // Tolga, DZ
  370181: 'مليط', // Mellit, SD
  2496232: 'فرندة', // Frenda, DZ
  2508102: 'عين فكرون', // Aïn Fakroun, DZ
  2495601: 'قمار', // Guemar, DZ
  2487882: 'مروانة', // Merouana, DZ
  2545017: 'جرادة', // Jerada, MA
  2507943: 'عين الصفراء', // Aïn Sefra, DZ
  379427: 'الحصاحيصا', // Al Hasaheisa, SD
  2485540: 'الونزة', // Ouenza, DZ
  380757: 'أبو جبيهة', // Abu Jibeha, SD
  2491913: 'خميس الخشنة', // Khemis el Khechna, DZ
  88562: 'التاج', // At Tāj, LY
  2497509: 'الميلية', // El Milia, DZ
  2527915: 'تنغير', // Tinghir, MA
  361495: 'العياط', // Al ‘Ayyāţ, EG
  2550806: 'العيون الشرقية', // El Aïoun, MA
  359541: 'العين السخنة', // Al ‘Ayn as Sukhnah, EG
  110250: 'عفيف', // Afif, SA
  2482090: 'سدراتة', // Sedrata, DZ
  2471055: 'فوشانة', // Fouchana, TN
  2464953: 'سليمان', // Soliman, TN
  2473639: 'الجديدة', // Jedeïda, TN
  350207: 'رأس غارب', // Ras Gharib, EG
  2479161: 'سور الغزلان', // Sour el Ghozlane, DZ
  2526452: 'زاكورة', // Zagora, MA
  56166: 'جلب', // Jilib, SO
  2559217: 'آيت أورير', // Ait Ourir, MA
  2470579: 'حمام سوسة', // Hammam Sousse, TN
  373198: 'كبكابية', // Kabkābīyah, SD
  56399: 'جمامة', // Jamaame, SO
  65170: 'بارديرا', // Baardheere, SO
  2556570: 'أزيلال', // Azilal, MA
  2478876: 'تاجنانت', // Tadjenanet, DZ
  2532822: 'سيدي يحيى الغرب', // Sidi Yahia El Gharb, MA
  2499104: 'ذراع الميزان', // Draa el Mizan, DZ
  2476396: 'تيميزارت', // Timizart, DZ
  2477462: 'تبسبست', // Tebesbest, DZ
  2530155: 'تاونات', // Taounate, MA
  2502939: 'بو إسماعيل', // Bou Ismaïl, DZ
  2488722: 'مفتاح', // Meftah, DZ
  2473470: 'قرمدة', // Gremda, TN
  2479183: 'الصومعة', // Souma, DZ
  2484835: 'أولاد موسى', // Ouled Moussa, DZ
  379102: 'المجلد', // Al Mijlad, SD
  2380817: 'بوقادوم', // Bougadoum, MR
  2482939: 'الرواشد', // Rouached, DZ
  2493956: 'هيليوبوليس', // Héliopolis, DZ
  2476700: 'تغنيف', // Tighenif, DZ
  2498172: 'الحجيرة', // El Hadjira, DZ
  2487620: 'متليلي الشعانبة', // Metlili Chaamba, DZ
  2498775: 'الأبيض سيدي الشيخ', // El Abiodh Sidi Cheikh, DZ
  2526435: 'زايو', // Zaïo, MA
  2469250: 'منزل تميم', // Menzel Temime, TN
  2557500: 'أورير', // Aourir, MA
  2550252: 'الحاجب', // El Hajeb, MA
  2503147: 'بوقرة', // Bougara, DZ
  359678: 'الطور', // El-Tor, EG
  101516: 'تيماء', // Taymā’, SA
  291763: 'كلباء', // Kalbā, AE
  347749: 'سمسطا', // Sumusţā as Sulţānī, EG
  2537538: 'أزغنغان', // Zeghanghane, MA
  2500737: 'الدبيلة', // Debila, DZ
  2501362: 'شتوان', // Chetouane, DZ
  2506404: 'آريس', // Arris, DZ
  2508225: 'عين الذهب', // ’Aïn Deheb, DZ
  91812: 'سدة الهندية', // Saddat al Hindīyah, IQ
  366846: 'سنكات', // Sinkat, SD
  2480618: 'سيدي الشحمي', // Sidi ech Chahmi, DZ
  2498752: 'العفرون', // El Affroun, DZ
  357039: 'فايد', // Fāyīd, EG
  371745: 'كتم', // Kutum, SD
  2490297: 'ماكودة', // Makouda, DZ
  2471287: 'دوز', // Douz, TN
  2483968: 'رأس العيون', // Râs el Aïoun, DZ
  2503654: 'برج الغدير', // Bordj Ghdir, DZ
  2504553: 'بني تامو', // Beni Tamou, DZ
  2494962: 'حجوط', // Hadjout, DZ
  54715: 'لوق', // Luuq, SO
  2504703: 'بني دوالة', // Beni Douala, DZ
  378271: 'السوكي', // As Sūkī, SD
  2498590: 'العطاف', // El Attaf, DZ
  2498667: 'العوينات', // El Aouinet, DZ
  415561: 'بدر', // Badr, EG
  2508130: 'عين الملح', // ’Aïn el Melh, DZ
  377962: 'بابنوسة', // Babanūsah, SD
  2492809: 'قايس', // Kaïs, DZ
  2482211: 'سبدو', // Sebdou, DZ
  2552317: 'دمنات', // Demnate, MA
  2468925: 'ميدون', // Midoun, TN
  2492920: 'جديوية', // Djidiouia, DZ
  2549356: 'أرفود', // Arfoud, MA
  2503156: 'بوقاعة', // Bougaa, DZ
  95788: 'هيت', // Hīt, IQ
  2488716: 'مقارين', // Megarine, DZ
  2488616: 'مهدية', // Mehdia daira de meghila, DZ
  366426: 'تندلتي', // Tandaltī, SD
  2508275: 'عين البنيان', // ’Aïn Benian, DZ
  2496241: 'فريحة', // Freha, DZ
  2560774: 'عين تاوجطات', // Aïn Taoujdat, MA
  2479966: 'سيدي موسى', // Sidi Moussa, DZ
  163915: 'صوران', // Şūrān, SY
  8299790: 'تامسنا', // Tamesna, MA
  2491042: 'الأربعاء نايث إيراثن', // L’Arbaa Naït Irathen, DZ
  2508059: 'عين كرشة', // Aïn Kercha, DZ
  2483000: 'الرباح', // Robbah, DZ
  2553303: 'شيشاوة', // Chichaoua, MA
  2502962: 'بوينان', // Bouinan, DZ
  379416: 'الحواتة', // Al Ḩawātah, SD
  2504110: 'بريان', // Berriane, DZ
  2487805: 'مسكيانة', // Meskiana, DZ
  2479203: 'الأرجام', // Lardjem, DZ
  2498000: 'الإدريسية', // El Idrissia, DZ
  2481058: 'سيدي عمران', // Sidi Amrane, DZ
  2479916: 'سيدي عقبة', // Sidi Okba, DZ
  2508309: 'عين عبيد', // ’Aïn Abid, DZ
  2499116: 'ذراع بن خدة', // Draa Ben Khedda, DZ
  2477148: 'تنس', // Ténès, DZ
  7602388: 'شحات', // Shahhat, LY
  2474399: 'زيغود يوسف', // Zighout Youcef, DZ
  2508157: 'عين الحجل', // Ain el Hadjel, DZ
  2486825: 'موزاية', // Mouzaïa, DZ
  2495846: 'القرارم قوقة', // Grarem, DZ
  2494548: 'الحمامات', // Hammamet, DZ
  2496042: 'الغزوات', // Ghazaouet, DZ
  2504486: 'ابن مهيدي', // Ben Mehidi, DZ
  367972: 'رفاعة', // Rufā‘a, SD
  2508152: 'عين الحمام', // ’Aïn el Hammam, DZ
  2475764: 'تيزي غنيف', // Tizi Gheniff, DZ
  2542147: 'ميسور', // Missour, MA
  2501465: 'الشراقة', // Cheraga, DZ
  165060: 'صافيتا', // Şāfītā, SY
  63571: 'بور حقبة', // Buurhakaba, SO
  2486284: 'ندرومة', // Nedroma, DZ
  2220153: 'الأصابعة', // Al Aşābi‘ah, LY
  2501767: 'الشارف', // Charef, DZ
  2476915: 'ثنية الأحد', // Theniet el Had, DZ
  2503033: 'بوحنيفية', // Bou Hanifia el Hamamat, DZ
  2507155: 'عمي موسى', // Ammi Moussa, DZ
  2485551: 'وادي الزناتي', // Oued Zenati, DZ
  107744: 'بدر', // Badr Ḩunayn, SA
  2467898: 'قرمبالية', // Grombalia, TN
  2473913: 'أكودة', // Akouda, TN
  2498782: 'العبادية', // El Abadia, DZ
  2380670: 'بوتلميت', // Boutilimitt, MR
  374290: 'حلايب', // Hala'ib, EG
  409682: 'ثول', // Thuwal, SA
  102451: 'صامطة', // Şāmitah, SA
  359749: 'أطفيح', // Aţfīḩ, EG
  351766: 'موط', // Mūţ, EG
  2503852: 'البيرين', // Birine, DZ
  2500904: 'دار الشيوخ', // Dar Chioukh, DZ
  62788: 'عيل طير', // Ceeldheer, SO
  2481207: 'سيدي عكاشة', // Sidi Akkacha, DZ
  2493918: 'الحناية', // Hennaya, DZ
  2506043: 'عزازقة', // Azazga, DZ
  292239: 'دبا الحصن', // Dibba Al-Hisn, AE
  99759: 'الدجيل', // Dujail, IQ
  2477255: 'التلاغمة', // Telerghma, DZ
  377690: 'بربر', // Berber, SD
  2502239: 'بوتليليس', // Bou Tlelis, DZ
  2501525: 'شلالة العذاورة', // Chellalat el Adhaouara, DZ
  2498183: 'الحجار', // El Hadjar, DZ
  379535: 'الفولة', // Al Fūlah, SD
  2469230: 'مقرين', // Mégrine, TN
  2500401: 'ديدوش مراد', // Didouche Mourad, DZ
  106102: 'حقل', // al Haql, SA
  2484846: 'أولاد ميمون', // Ouled Mimoun, DZ
  281715: 'صوريف', // Surif, PS
  368230: 'رهيد البردي', // Rahad al Bardi, SD
  2468245: 'قرطاج', // Carthage, TN
  2464804: 'تاكلسة', // Takelsa, TN
  2469386: 'مجاز الباب', // Medjez el Bab, TN
  108048: 'السليل', // As Sulayyil, SA
  2506519: 'أغريب', // Arhribs, DZ
  7870039: 'الوردانين', // Ouerdanine, TN
  2537469: 'سلوان', // Selouane, MA
  2481389: 'سيدي العبدلي', // Sidi Abdelli, DZ
  380348: 'أبو زبد', // Abū Zabad, SD
  101322: 'تربة', // Turabah, SA
  2501323: 'الشفة', // Chiffa, DZ
  2474506: 'زريبة الوادي', // Zeribet el Oued, DZ
  2473489: 'المرناقية', // La Mornaghia, TN
  2502686: 'بومهرة أحمد', // Boumahra Ahmed, DZ
  2485636: 'وادي الأبطال', // Oued el Abtal, DZ
  2468561: 'نفطة', // Nefta, TN
  2475752: 'تيزي نثلاثة', // Tizi-n-Tleta, DZ
  2489987: 'مازونة', // Mazouna, DZ
  2526239: 'ستي فاطمة', // Setti Fatma, MA
  2473229: 'الشابة', // Chebba, TN
  2490180: 'المنصورة', // Mansourah, DZ
  2376189: 'تيكان', // Tékane, MR
  50672: 'ونلوين', // Wanlaweyn, SO
  2549750: 'القصيبة', // El Ksiba, MA
  2474638: 'زمورة', // Zemoura, DZ
  2472722: 'بني خيار', // Beni Khiar, TN
  2501508: 'شميني', // Chemini, DZ
  2473654: 'الجم', // El Jem, TN
  2473190: 'الساحلين', // Sahline, TN
  2561124: 'أحفير', // Ahfir, MA
  2464378: 'أم العرائس', // Moularès, TN
  2504385: 'بن سكران', // Bensekrane, DZ
  288721: 'بدبد', // Bidbid, OM
  2464522: 'تينجة', // Tinja, TN
  2485633: 'وادي العلايق', // Oued el Alleug, DZ
  2478509: 'الطيبات', // Taïbet, DZ
  2463941: 'زاوية سوسة', // Zaouiet Sousse, TN
  2478831: 'تادمايت', // Tadmaït, DZ
  2473531: 'المطوية', // Métouia, TN
  2503237: 'بوجيمة', // Boudjima, DZ
  2501289: 'الشرفة', // Chorfa, DZ
  2529362: 'طاطا', // Tata, MA
  104578: 'مهد الذهب', // Mahd adh Dhahab, SA
  104923: 'خليص', // Khulayş, SA
  248803: 'جديتا', // Judita, JO
  8045596: 'باكي', // Baki, SO
  376332: 'دوكا', // Doka, SD
  2504616: 'بني مستار', // Beni Mester, DZ
  2503620: 'برج زمورة', // Bordj Zemoura, DZ
  371870: 'كريمة', // Kuraymah, SD
  2501873: 'شعبة العامر', // Chabet el Ameur, DZ
  2464809: 'تاجروين', // Tajerouine, TN
  2504136: 'برحال', // Berrahal, DZ
  2502034: 'بريزينة', // Brezina, DZ
  2557533: 'أولوز', // Aoulouz, MA
  60019: 'ايل', // Eyl, SO
  2469262: 'منزل بوزلفة', // Mennzel Bou Zelfa, TN
  2549981: 'قلعة مكونة', // Kelaat Mgouna, MA
  2473876: 'العالية', // El Alia, TN
  379014: 'القطينة', // Al Qiţena, SD
  2464795: 'تالة', // Thala, TN
  2468329: 'قلعة الأندلس', // Galaat el Andeless, TN
  2561358: 'أكوراي', // Agouraï, MA
  2475740: 'تيزي راشد', // Tizi Rached, DZ
  248299: 'ماحص', // Māḩiş, JO
  2474583: 'زرالدة', // Zeralda, DZ
  6546693: 'بوجنيبة', // Boujniba, MA
  2506623: 'الأربعطاش', // Arbatache, DZ
  284446: 'مخيم بلاطة', // Balāţah, PS
  377724: 'بارا', // Bārah, SD
  63689: 'بولبردي', // Buulobarde, SO
  2482390: 'السحاولة', // Saoula, DZ
  109915: 'البطالية', // Al Baţţālīyah, SA
  2508180: 'عين البرد', // ’Aïn el Berd, DZ
  2542230: 'ميضار', // Midar, MA
  2476917: 'الثنية', // Thenia, DZ
  2550985: 'الدريوش', // Driouch, MA
  2556996: 'آسا', // Assa, MA
  286188: 'طاقة', // Ţāqah, OM
  6911696: 'طينطان', // Ṭinṭâne, MR
  2539139: 'أولاد الطيب', // Oulad Tayeb, MA
  2376976: 'الغبرة', // Elghabra, MR
  2561290: 'أكلموس', // Aguelmous, MA
  2378160: 'مقطع الحجار', // Magṭa‘ Laḥjar, MR
  2472724: 'بني خلاد', // Beni Khalled, TN
  2486505: 'الناصرية', // Naciria, DZ
  2493605: 'آغرام', // Ighram, DZ
};
