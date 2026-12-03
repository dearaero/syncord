import type {Catalog,Locale} from './core';
const keys=['usernameSwap.name','usernameSwap.description'] as const;
type Row=readonly string[];
const messages:Record<Locale,Row>={
 'en-US':['Username Swap','Shows everyone’s account username where Discord shows their display name or server nickname, and the display name where the username normally appears.'],
 tr:['Kullanıcı Adı Değişimi','Discord’un görünen adı veya sunucu takma adını gösterdiği her yerde hesabın kullanıcı adını, kullanıcı adının yazdığı yerde de görünen adı gösterir.'],
 'es-ES':['Intercambio de nombre de usuario','Muestra el nombre de usuario de la cuenta donde Discord muestra el nombre visible o el apodo del servidor, y el nombre visible donde suele aparecer el nombre de usuario.'],
 de:['Benutzernamen-Tausch','Zeigt den Benutzernamen des Kontos dort, wo Discord den Anzeigenamen oder Server-Spitznamen zeigt, und den Anzeigenamen dort, wo sonst der Benutzername steht.'],
 ja:['ユーザー名入れ替え','Discord が表示名やサーバーニックネームを表示する場所にアカウントのユーザー名を、ユーザー名が表示される場所に表示名を表示します。'],
 fr:['Échange de nom d’utilisateur','Affiche le nom d’utilisateur du compte là où Discord montre le nom d’affichage ou le pseudo du serveur, et le nom d’affichage là où figure habituellement le nom d’utilisateur.'],
 'pt-BR':['Troca de nome de usuário','Mostra o nome de usuário da conta onde o Discord exibe o nome de exibição ou o apelido do servidor, e o nome de exibição onde normalmente aparece o nome de usuário.'],
 ru:['Обмен имён пользователя','Показывает имя пользователя аккаунта там, где Discord показывает отображаемое имя или никнейм на сервере, а отображаемое имя — там, где обычно стоит имя пользователя.'],
 it:['Scambio nome utente','Mostra il nome utente dell’account dove Discord mostra il nome visualizzato o il nickname del server, e il nome visualizzato dove di solito compare il nome utente.'],
 nl:['Gebruikersnaam wisselen','Toont de gebruikersnaam van het account waar Discord de weergavenaam of serverbijnaam toont, en de weergavenaam waar normaal de gebruikersnaam staat.'],
 pl:['Zamiana nazwy użytkownika','Pokazuje nazwę użytkownika konta tam, gdzie Discord wyświetla nazwę wyświetlaną lub pseudonim na serwerze, a nazwę wyświetlaną tam, gdzie zwykle jest nazwa użytkownika.'],
 'zh-CN':['用户名互换','在 Discord 显示显示名称或服务器昵称的地方显示账号用户名，在通常显示用户名的地方显示显示名称。'],
 id:['Tukar Nama Pengguna','Menampilkan nama pengguna akun di tempat Discord menampilkan nama tampilan atau nama panggilan server, dan nama tampilan di tempat nama pengguna biasanya muncul.'],
 fa:['جابه‌جایی نام کاربری','در هر جایی که دیسکورد نام نمایشی یا لقب سرور را نشان می‌دهد، نام کاربری حساب را نشان می‌دهد و در جای نام کاربری، نام نمایشی را.'],
 cs:['Prohození uživatelského jména','Zobrazí uživatelské jméno účtu tam, kde Discord ukazuje zobrazované jméno nebo přezdívku na serveru, a zobrazované jméno tam, kde je obvykle uživatelské jméno.'],
 vi:['Đổi tên người dùng','Hiển thị tên người dùng của tài khoản ở nơi Discord hiển thị tên hiển thị hoặc biệt danh máy chủ, và tên hiển thị ở nơi thường có tên người dùng.'],
 ko:['사용자명 바꾸기','Discord가 표시 이름이나 서버 별명을 보여주는 곳에 계정 사용자명을, 사용자명이 보이는 곳에 표시 이름을 보여줍니다.'],
 uk:['Обмін імен користувача','Показує ім’я користувача облікового запису там, де Discord показує відображуване ім’я або псевдонім на сервері, а відображуване ім’я — там, де зазвичай стоїть ім’я користувача.'],
};
export function usernameSwapCatalog(locale:Locale):Catalog{const row=messages[locale];return Object.fromEntries(keys.map((key,i)=>[key,row[i]??messages['en-US'][i]??key]));}
