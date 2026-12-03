import type {Catalog,Locale} from './core';
const keys=['notes.more','notes.insert','notes.in_trash','notes.show_list','notes.empty','notes.new_meeting','notes.new_tasks'] as const;
type Row=readonly string[];
const messages:Record<Locale,Row>={
 'en-US':['More options','Insert','This note is in the trash.','Show notes list','Pick a note from the list or create a new one.','New meeting note','New task list'],
 tr:['Diğer seçenekler','Ekle','Bu not çöp kutusunda.','Not listesini göster','Listeden bir not seç ya da yeni bir not oluştur.','Yeni toplantı notu','Yeni yapılacaklar listesi'],
 'es-ES':['Más opciones','Insertar','Esta nota está en la papelera.','Mostrar lista de notas','Elige una nota de la lista o crea una nueva.','Nueva nota de reunión','Nueva lista de tareas'],
 de:['Weitere Optionen','Einfügen','Diese Notiz ist im Papierkorb.','Notizliste anzeigen','Wähle eine Notiz aus der Liste oder erstelle eine neue.','Neue Besprechungsnotiz','Neue Aufgabenliste'],
 ja:['その他のオプション','挿入','このメモはゴミ箱にあります。','メモ一覧を表示','一覧からメモを選ぶか、新しく作成してください。','新しい会議メモ','新しいタスクリスト'],
 fr:['Plus d’options','Insérer','Cette note est dans la corbeille.','Afficher la liste des notes','Choisissez une note dans la liste ou créez-en une.','Nouvelle note de réunion','Nouvelle liste de tâches'],
 'pt-BR':['Mais opções','Inserir','Esta nota está na lixeira.','Mostrar lista de notas','Escolha uma nota da lista ou crie uma nova.','Nova nota de reunião','Nova lista de tarefas'],
 ru:['Другие параметры','Вставить','Эта заметка в корзине.','Показать список заметок','Выберите заметку из списка или создайте новую.','Новая заметка встречи','Новый список задач'],
 it:['Altre opzioni','Inserisci','Questa nota è nel cestino.','Mostra elenco note','Scegli una nota dall’elenco o creane una nuova.','Nuova nota riunione','Nuovo elenco attività'],
 nl:['Meer opties','Invoegen','Deze notitie staat in de prullenbak.','Notitielijst tonen','Kies een notitie uit de lijst of maak een nieuwe.','Nieuwe vergadernotitie','Nieuwe takenlijst'],
 pl:['Więcej opcji','Wstaw','Ta notatka jest w koszu.','Pokaż listę notatek','Wybierz notatkę z listy lub utwórz nową.','Nowa notatka ze spotkania','Nowa lista zadań'],
 'zh-CN':['更多选项','插入','此笔记在回收站中。','显示笔记列表','从列表中选择笔记，或新建一个。','新建会议笔记','新建任务清单'],
 id:['Opsi lainnya','Sisipkan','Catatan ini ada di sampah.','Tampilkan daftar catatan','Pilih catatan dari daftar atau buat yang baru.','Catatan rapat baru','Daftar tugas baru'],
 fa:['گزینه‌های بیشتر','درج','این یادداشت در سطل زباله است.','نمایش فهرست یادداشت‌ها','یادداشتی از فهرست انتخاب کنید یا یادداشت تازه‌ای بسازید.','یادداشت جلسهٔ جدید','فهرست کارهای جدید'],
 cs:['Další možnosti','Vložit','Tato poznámka je v koši.','Zobrazit seznam poznámek','Vyberte poznámku ze seznamu nebo vytvořte novou.','Nová poznámka ze schůzky','Nový seznam úkolů'],
 vi:['Tùy chọn khác','Chèn','Ghi chú này đang ở thùng rác.','Hiện danh sách ghi chú','Chọn một ghi chú trong danh sách hoặc tạo ghi chú mới.','Ghi chú cuộc họp mới','Danh sách việc cần làm mới'],
 ko:['추가 옵션','삽입','이 메모는 휴지통에 있습니다.','메모 목록 표시','목록에서 메모를 고르거나 새로 만드세요.','새 회의 메모','새 할 일 목록'],
 uk:['Інші параметри','Вставити','Ця нотатка в кошику.','Показати список нотаток','Виберіть нотатку зі списку або створіть нову.','Нова нотатка зустрічі','Новий список завдань'],
};
export function notesUiCatalog(locale:Locale):Catalog{const row=messages[locale];return Object.fromEntries(keys.map((key,i)=>[key,row[i]??messages['en-US'][i]??key]));}
