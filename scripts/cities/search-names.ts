/**
 * More spellings people type for a city, by GeoNames id, where GeoNames has none of
 * them. They are searched and never shown.
 */
export const SEARCH_NAMES: Readonly<Record<number, readonly string[]>> = {
  // Egypt
  347907: ['Sennoures'], // Sinnuris
  349076: ['Shubra Al Khaimah', 'Shoubra El Kheima'], // Shubra al Khaymah
  349717: ['Samalout'], // Samalut
  350789: ['Qalyoub'], // Qalyub
  352951: ['Mallawy'], // Mallawi
  355026: ['Gerga'], // Jirja
  356989: ['Faqous'], // Faqus
  358048: ['Domyat'], // Damietta
  358108: ['Desouk', 'Desouq'], // Disuq
  358269: ['Dairout'], // Dayrut
  358821: ['Belqas'], // Bilqas
  359173: ['Beni Sweif', 'Bani Sweif'], // Bani Suwayf
  359815: ['El Senbellawein', 'El Sinbillawin'], // As Sinbillawayn
  360048: ['Ashmoun'], // Ashmun
  360686: ['El Menia'], // Minya
  360716: ['El Matareya'], // Al Matariyah
  360761: ['Al Mansurah'], // Mansoura
  360890: ['El Khosous'], // Al Khusus
  361179: ['El Hawamdia'], // Al Hawamidiyah
  361473: ['El Badrashin', 'El Badrasheen'], // Al Badrashayn
  12451089: ['El Obour'], // Al-Ubur
  // Saudi Arabia
  101732: ['Onaizah', 'Unayzah'], // Unaizah
  105072: ['Khamis Musheit'], // Khamis Mushait
  106297: ['Hafr Al Batin'], // Hafar Al-Batin
  108841: ['AlUla'], // Al-Ula
  109101: ['Al Ahsa', 'Al Hasa', 'الأحساء'], // Al Mubarraz, in the Ahsa oasis
  109353: ['Alkharj'], // Al Kharj
  109571: ['Al Ahsa', 'Al Hasa', 'الأحساء'], // Hofuf, in the Ahsa oasis
  110325: ['Dawadmi'], // Ad Dawadimi
  // Gulf and Yemen
  72968: ['Mareb'], // Marib, YE
  288764: ['Bousher', 'Bowsher'], // Bawshar, OM
  289847: ['Al Daayen'], // Az Zaayin, QA
  11524601: ['Jabal Ali'], // Jebel Ali, AE
  12042053: ['Mussafah'], // Musaffah, AE
  // Iraq
  90026: ['Tuz Khormato'], // Tuz Khurmatu
  92430: ['قرقوش', 'بغديدا'], // Al-Hamdaniya, the district of Qaraqosh
  98463: ['Sulaimaniyah', 'Suleymaniyah'], // Sulaymaniyah
  6765385: ['عانة'], // Anah
  // Jordan, Lebanon, Palestine, Syria
  173377: ['Qamishly'], // Al-Qamishli, SY
  173811: ['Al Hassakeh'], // Al-Hasakah, SY
  248382: ['Maan'], // Ma'an, JO
  278913: ['Nabatiyeh'], // Nabatiye, LB
  282457: ['Qalqilia'], // Qalqilyah, PS
  285108: ['Al Bireh', 'El Bireh'], // Al Birah, PS
  7838895: ['Ar Rusayfah'], // Russeifa, JO
  13286467: ['Suweileh'], // Suwaylih, JO
  // North Africa and Somalia
  64013: ['Bossaso'], // Bosaso, SO
  2210221: ['Tarhouna'], // Tarhuna, LY
  2216349: ['Janzour'], // Janzur, LY
  2472431: ['Ben Guerdane'], // Ben Gardane, TN
  2532394: ['سوق الأربعاء الغرب'], // Souq Larbaa al Gharb, MA
  2549979: ['Kelaat Sraghna'], // El Kelaa des Sraghna, MA
  2555745: ['Bni Mellal'], // Beni Mellal, MA
  12718684: ['سيدي سليمان الشراعة'], // Sidi Slimane Echcharaa, MA
  12718688: ['سوق الأربعاء الغرب'], // Souk El Arbaa, MA
  // Elsewhere
  2389853: ['بنغي'], // Bangui, CF
  3042030: ['فادوتس'], // Vaduz, LI
  3378644: ['جورج تاون'], // Georgetown, GY
  8063361: ['نغيرولمود'], // Ngerulmud, PW
};
