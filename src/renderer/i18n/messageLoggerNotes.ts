import type {Catalog,Locale} from './core';
const keys=['deleted_by','deleted_by_edited','deleted_by_count'] as const;
const messages:Record<Locale,readonly [string,string,string]>={
  'en-US':['Deleted by {name}','Deleted by {name} · was edited','{count} messages deleted by {name}'],
  tr:['{name} tarafından silindi','{name} tarafından silindi · düzenlenmişti','{name} tarafından {count} mesaj silindi'],
  'es-ES':['Eliminado por {name}','Eliminado por {name} · fue editado','{name} eliminó {count} mensajes'],
  de:['Von {name} gelöscht','Von {name} gelöscht · war bearbeitet','{name} hat {count} Nachrichten gelöscht'],
  ja:['{name} が削除','{name} が削除 · 編集済み','{name} が {count} 件のメッセージを削除'],
  fr:['Supprimé par {name}','Supprimé par {name} · avait été modifié','{name} a supprimé {count} messages'],
  'pt-BR':['Apagada por {name}','Apagada por {name} · foi editada','{name} apagou {count} mensagens'],
  ru:['Удалено: {name}','Удалено: {name} · было изменено','Удалено сообщений: {count} ({name})'],
  it:['Eliminato da {name}','Eliminato da {name} · era stato modificato','{name} ha eliminato {count} messaggi'],
  nl:['Verwijderd door {name}','Verwijderd door {name} · was bewerkt','{name} heeft {count} berichten verwijderd'],
  pl:['Usunięte przez {name}','Usunięte przez {name} · było edytowane','{name} usunął(-ęła) {count} wiadomości'],
  'zh-CN':['已被 {name} 删除','已被 {name} 删除 · 曾编辑','{name} 删除了 {count} 条消息'],
  id:['Dihapus oleh {name}','Dihapus oleh {name} · pernah disunting','{name} menghapus {count} pesan'],
  fa:['حذف‌شده توسط {name}','حذف‌شده توسط {name} · ویرایش شده بود','{name} {count} پیام را حذف کرد'],
  cs:['Smazal(a) {name}','Smazal(a) {name} · bylo upraveno','{name} smazal(a) {count} zpráv'],
  vi:['{name} đã xóa','{name} đã xóa · đã từng chỉnh sửa','{name} đã xóa {count} tin nhắn'],
  ko:['{name} 님이 삭제함','{name} 님이 삭제함 · 수정됨','{name} 님이 메시지 {count}개를 삭제함'],
  uk:['Видалено: {name}','Видалено: {name} · було змінено','Видалено повідомлень: {count} ({name})'],
};
export function messageLoggerNotesCatalog(locale:Locale):Catalog{return Object.fromEntries(keys.map((key,index)=>['messageLogger.'+key,messages[locale][index]]));}
