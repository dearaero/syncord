import type {Catalog,Locale} from './core';
const keys=['all','messages','privacy','media','appearance','tools','label'] as const;
const messages:Record<Locale,readonly [string,string,string,string,string,string,string]>={
  'en-US':['All','Messages','Privacy & safety','Voice & media','Look & profile','Tools','Plugin categories'],
  tr:['Tümü','Mesajlaşma','Gizlilik ve güvenlik','Ses ve medya','Görünüm ve profil','Araçlar','Eklenti kategorileri'],
  'es-ES':['Todos','Mensajes','Privacidad y seguridad','Voz y multimedia','Aspecto y perfil','Herramientas','Categorías de plugins'],
  de:['Alle','Nachrichten','Privatsphäre & Sicherheit','Sprache & Medien','Aussehen & Profil','Werkzeuge','Plugin-Kategorien'],
  ja:['すべて','メッセージ','プライバシーと安全','音声とメディア','外観とプロフィール','ツール','プラグインのカテゴリ'],
  fr:['Tous','Messages','Confidentialité et sécurité','Voix et médias','Apparence et profil','Outils','Catégories de plugins'],
  'pt-BR':['Todos','Mensagens','Privacidade e segurança','Voz e mídia','Aparência e perfil','Ferramentas','Categorias de plugins'],
  ru:['Все','Сообщения','Приватность и безопасность','Голос и медиа','Вид и профиль','Инструменты','Категории плагинов'],
  it:['Tutti','Messaggi','Privacy e sicurezza','Voce e media','Aspetto e profilo','Strumenti','Categorie di plugin'],
  nl:['Alle','Berichten','Privacy en veiligheid','Spraak en media','Uiterlijk en profiel','Hulpmiddelen','Plugincategorieën'],
  pl:['Wszystkie','Wiadomości','Prywatność i bezpieczeństwo','Głos i multimedia','Wygląd i profil','Narzędzia','Kategorie wtyczek'],
  'zh-CN':['全部','消息','隐私与安全','语音与媒体','外观与资料','工具','插件分类'],
  id:['Semua','Pesan','Privasi & keamanan','Suara & media','Tampilan & profil','Alat','Kategori plugin'],
  fa:['همه','پیام‌ها','حریم خصوصی و امنیت','صدا و رسانه','ظاهر و نمایه','ابزارها','دسته‌های افزونه'],
  cs:['Vše','Zprávy','Soukromí a bezpečnost','Hlas a média','Vzhled a profil','Nástroje','Kategorie pluginů'],
  vi:['Tất cả','Tin nhắn','Quyền riêng tư & an toàn','Giọng nói & đa phương tiện','Giao diện & hồ sơ','Công cụ','Danh mục plugin'],
  ko:['전체','메시지','개인정보 및 보안','음성 및 미디어','모양 및 프로필','도구','플러그인 카테고리'],
  uk:['Усі','Повідомлення','Приватність і безпека','Голос і медіа','Вигляд і профіль','Інструменти','Категорії плагінів'],
};
export function pluginCategoriesCatalog(locale:Locale):Catalog{return Object.fromEntries(keys.map((key,index)=>['pluginCategory.'+key,messages[locale][index]]));}
