import type {Catalog,Locale} from './core';
const keys=['name','description'] as const;
const messages:Record<Locale,readonly [string,string]>={
  'en-US':['Volume Booster','Raises the limit of Discord’s own user and stream volume slider from 200% to 400%.'],
  tr:['Ses Yükseltici','Discord’un kendi kullanıcı ve yayın ses çubuğunun sınırını %200’den %400’e çıkarır.'],
  'es-ES':['Amplificador de volumen','Sube el límite del control de volumen de usuario y de transmisión de Discord del 200 % al 400 %.'],
  de:['Lautstärke-Booster','Hebt die Grenze von Discords eigenem Nutzer- und Stream-Lautstärkeregler von 200 % auf 400 % an.'],
  ja:['音量ブースター','Discord標準のユーザー・配信音量スライダーの上限を200%から400%に引き上げます。'],
  fr:['Amplificateur de volume','Relève la limite du curseur de volume utilisateur et de stream de Discord de 200 % à 400 %.'],
  'pt-BR':['Amplificador de volume','Aumenta o limite do controle de volume de usuário e de transmissão do Discord de 200% para 400%.'],
  ru:['Усилитель громкости','Поднимает предел встроенного ползунка громкости пользователя и трансляции Discord с 200% до 400%.'],
  it:['Amplificatore volume','Alza il limite del cursore del volume utente e stream di Discord dal 200% al 400%.'],
  nl:['Volumeversterker','Verhoogt de limiet van Discords eigen gebruikers- en streamvolumeschuif van 200% naar 400%.'],
  pl:['Wzmacniacz głośności','Podnosi limit wbudowanego suwaka głośności użytkownika i transmisji Discorda z 200% do 400%.'],
  'zh-CN':['音量增强','将 Discord 自带的用户和直播音量滑块上限从 200% 提高到 400%。'],
  id:['Penguat Volume','Menaikkan batas penggeser volume pengguna dan siaran bawaan Discord dari 200% ke 400%.'],
  fa:['تقویت‌کننده صدا','سقف نوار صدای کاربر و پخش زنده خود دیسکورد را از ۲۰۰٪ به ۴۰۰٪ می‌رساند.'],
  cs:['Zesilovač hlasitosti','Zvýší limit vestavěného posuvníku hlasitosti uživatele a streamu v Discordu z 200 % na 400 %.'],
  vi:['Tăng âm lượng','Nâng giới hạn thanh âm lượng người dùng và luồng phát của Discord từ 200% lên 400%.'],
  ko:['볼륨 부스터','Discord 기본 사용자·방송 볼륨 슬라이더의 한도를 200%에서 400%로 올려요.'],
  uk:['Підсилювач гучності','Піднімає межу вбудованого повзунка гучності користувача й трансляції Discord з 200% до 400%.'],
};
export function volumeBoosterCatalog(locale:Locale):Catalog{return Object.fromEntries(keys.map((key,index)=>['volumeBooster.'+key,messages[locale][index]]));}
