import type {Catalog,Locale} from './core';
const keys=['name','description'] as const;
const messages:Record<Locale,readonly [string,string]>={
  'en-US':['Link Cleaner','Removes tracking parameters (utm_, fbclid, si…) from links in messages you send or edit.'],
  tr:['Link Temizleyici','Gönderdiğin veya düzenlediğin mesajlardaki linklerden takip eklerini (utm_, fbclid, si…) siler.'],
  'es-ES':['Limpiador de enlaces','Quita los parámetros de rastreo (utm_, fbclid, si…) de los enlaces en los mensajes que envías o editas.'],
  de:['Link-Bereiniger','Entfernt Tracking-Parameter (utm_, fbclid, si…) aus Links in Nachrichten, die du sendest oder bearbeitest.'],
  ja:['リンククリーナー','送信・編集するメッセージ内のリンクから追跡パラメータ（utm_、fbclid、si…）を削除します。'],
  fr:['Nettoyeur de liens','Supprime les paramètres de suivi (utm_, fbclid, si…) des liens dans les messages que tu envoies ou modifies.'],
  'pt-BR':['Limpador de links','Remove parâmetros de rastreamento (utm_, fbclid, si…) dos links nas mensagens que você envia ou edita.'],
  ru:['Очистка ссылок','Удаляет параметры отслеживания (utm_, fbclid, si…) из ссылок в отправляемых и редактируемых сообщениях.'],
  it:['Pulitore di link','Rimuove i parametri di tracciamento (utm_, fbclid, si…) dai link nei messaggi che invii o modifichi.'],
  nl:['Linkopschoner','Verwijdert trackingparameters (utm_, fbclid, si…) uit links in berichten die je verstuurt of bewerkt.'],
  pl:['Czyściciel linków','Usuwa parametry śledzące (utm_, fbclid, si…) z linków w wysyłanych i edytowanych wiadomościach.'],
  'zh-CN':['链接清理','从你发送或编辑的消息链接中移除跟踪参数（utm_、fbclid、si…）。'],
  id:['Pembersih Tautan','Menghapus parameter pelacak (utm_, fbclid, si…) dari tautan di pesan yang kamu kirim atau sunting.'],
  fa:['پاک‌کننده لینک','پارامترهای ردیابی (utm_، fbclid، si…) را از لینک‌های پیام‌هایی که می‌فرستی یا ویرایش می‌کنی حذف می‌کند.'],
  cs:['Čistič odkazů','Odstraní sledovací parametry (utm_, fbclid, si…) z odkazů ve zprávách, které posíláš nebo upravuješ.'],
  vi:['Dọn liên kết','Xóa tham số theo dõi (utm_, fbclid, si…) khỏi liên kết trong tin nhắn bạn gửi hoặc chỉnh sửa.'],
  ko:['링크 정리','보내거나 수정하는 메시지의 링크에서 추적 매개변수(utm_, fbclid, si…)를 지워요.'],
  uk:['Очищувач посилань','Видаляє параметри відстеження (utm_, fbclid, si…) з посилань у повідомленнях, які ти надсилаєш або редагуєш.'],
};
export function linkCleanerCatalog(locale:Locale):Catalog{return Object.fromEntries(keys.map((key,index)=>['linkCleaner.'+key,messages[locale][index]]));}
