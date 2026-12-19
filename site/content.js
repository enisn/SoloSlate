// Each step uses the same project files and screenshot in both languages.
export const english = {
  title: 'SoloSlate • A local workspace for project files',
  heading: 'Your project, <em>mapped out.</em>',
  description:
    'Turn the Markdown files in your repo into a live Kanban board. Capture ideas and connect plans on a canvas, all in your project folder.',
  skip: 'Skip to tutorial',
  tutorial: 'Tutorial',
  questions: 'FAQ',
  npm: 'View on npm',
  language: 'Türkçe',
  quick: 'Start in your project directory',
  requires: 'Requires Node.js 22.13+',
  copy: 'Copy command',
  success: 'Copied',
  failure: 'Text selected. Copy it with Ctrl+C or ⌘C.',
  start: 'Follow the tutorial',
  preview: 'Explore the workspace',
  zoom: 'Open full screenshot',
  views: ['Kanban', 'Documents', 'Inbox', 'Canvas'],
  alt: {
    board:
      'Trailbook board with the Offline trail maps plan in progress and two of its four checklist items done.',
    documents:
      'Ten project files in Documents, with the Roadmaps collection and Build from docs in the sidebar.',
    capture: 'The Quick note dialog with a title and details typed in a single field over the project board.',
    inbox: 'Three ideas in the Inbox, each with a copy icon, Add to board and Plan idea.',
    reference: 'The open map expiry note with Copy reference and Agent prompt next to each other.',
    canvas: 'A saved route branches into a map and journal. The paths meet at Export a hike.',
  },
  guide: 'Hands-on tutorial',
  walk: 'Build a plan for offline maps.',
  intro:
    'Trailbook is a sample hiking app. Start with ten project documents and turn a hiker’s idea into a plan for offline maps. Unzip the starter and open the Trailbook folder in your terminal.',
  starter: 'Download starter',
  finished: 'Finished example',
  step: 'Step',
  steps: [
    [
      'documents',
      'Find the existing roadmap',
      'Run <code>npx soloslate</code> in <code>Trailbook/</code>. Open the local URL printed in the terminal if your browser stays closed. Select <strong>Roadmaps</strong> to read <code>.planning/ROADMAP.md</code>.',
      'Press <kbd>Ctrl</kbd> + <kbd>K</kbd> or <kbd>⌘</kbd> + <kbd>K</kbd> and search for <strong>Offline</strong> by title or path.',
    ],
    [
      'board',
      'Build a board from the files',
      'Choose <strong>Build from docs</strong> in the sidebar. Under <strong>Documents</strong>, open <strong>Offline trail maps</strong> and choose <strong>Add to board</strong> if the starter board skipped it. Drag its card to <strong>In progress</strong>.',
      'Check off “Save tiles locally” in <code>docs/Plans/Offline.md</code> in your editor. Save the file and watch the card go from 2/4 to 3/4.</p><p>Try <strong>Edit card</strong>. In <strong>Labels</strong>, enter <code>#priority/high #size/m</code>. Separate labels with spaces or commas. The # is optional. Save and click a label to filter the board. Click it again to clear the filter.',
    ],
    [
      'capture',
      'Catch an idea mid-task',
      'Press <kbd>N</kbd> and type these two lines in <strong>Quick note</strong>. The first line becomes the initial title. The filename uses the date and a random ID.',
      'Save with <kbd>Ctrl</kbd> + <kbd>Enter</kbd> or <kbd>⌘</kbd> + <kbd>Enter</kbd>. Find your new Markdown file in <strong>Inbox</strong>.',
    ],
    [
      'reference',
      'Bring one note into a chat',
      'Open the new note and choose <strong>Copy reference</strong>. Paste the path into a sentence in your existing agent conversation.',
      'Prefer a complete prompt? Choose <strong>Agent prompt</strong> and then <strong>Copy prompt</strong>. You decide where to paste it. SoloSlate never starts an agent.',
    ],
    [
      'inbox',
      'Connect the idea to a plan',
      'In <strong>Inbox</strong>, choose <strong>Plan idea</strong>. Select <code>docs/Plans/Offline.md</code> and choose <strong>Save changes</strong>. The note now points to the plan. Look under <strong>Planned</strong> to find it again.',
      'If there is no suitable plan, leave the link empty and add steps to the note itself. Its file stays in place.',
    ],
    [
      'canvas',
      'Draw the offline flow',
      'Choose <strong>Create canvas</strong>, name it <strong>On the trail</strong> and use <strong>Add file</strong> to place <strong>Saved routes</strong> and <strong>Offline trail maps</strong>. Select the link icon on each node in order to connect them.',
      'Drag the nodes by their headers. Use <strong>Add text</strong> to ask “Can we still follow the route in airplane mode?” Open the finished example to see the full diagram.',
    ],
  ],
  example:
    'Before we update the offline plan, what should we clarify about .soloslate/Inbox/2026-12-19-a3f8c21e.md?',
  faq: 'Working with your own repo',
  answers: [
    [
      'What changes on disk?',
      'Browsing leaves your files untouched. A board lives in <code>.soloslate/Boards/</code> as a Markdown file with columns and links. Diagrams use JSON Canvas in <code>.soloslate/Canvases/</code>. Notes go in <code>.soloslate/Inbox/</code>. Commit selected files or ignore <code>/.soloslate/</code>. On upgrade, review the migration with <code>npx soloslate migrate --dry-run</code> before confirming.',
    ],
    [
      'How do I install the agent skills?',
      'Run <code>npx soloslate skill</code> in your project to install four guides in <code>.agents/skills/</code>. Use <code>npx soloslate init --skill</code> to also seed a board. In a compatible agent session, try “Use $soloslate to review pending ideas with me. Ask about scope before editing a plan.”',
    ],
    [
      'Can I use Obsidian too?',
      'Open your project root as the vault. Both tools can read the same Markdown and JSON Canvas files. Obsidian may hide dot-folders including <code>.soloslate/</code>. SoloSlate supports simple wiki links, file and text nodes, and connections. Plugin-specific rendering can differ.',
    ],
    [
      'Why is a document missing?',
      'Check that you started in the right directory. Search uses titles and paths. Check .gitignore, symlinks and the 2 MiB file limit. Run <code>npx soloslate check</code> to review warnings and broken references.',
    ],
    [
      'Where does the server run?',
      'SoloSlate listens on your computer at the printed loopback address. File edits from your editor or agent update the browser automatically. Press Ctrl+C in the terminal to stop the server. If someone edited the same file, keep your draft, reopen the item and reconcile the changes.',
    ],
  ],
  top: 'Back to top',
}
export const turkish = {
  title: 'SoloSlate • Proje dosyaların için yerel çalışma alanı',
  heading: 'Tüm projen <em>gözünün önünde.</em>',
  description:
    'Projedeki Markdown dosyalarını canlı bir Kanban panosuna dönüştür. Fikirlerini kaydet, planlarını Canvas üzerinde bağla. Her şey proje klasöründe kalsın.',
  skip: 'Rehbere geç',
  tutorial: 'Rehber',
  questions: 'SSS',
  npm: 'npm’de gör',
  language: 'English',
  quick: 'Proje klasöründe çalıştır',
  requires: 'Node.js 22.13+ gerekir',
  copy: 'Komutu kopyala',
  success: 'Kopyalandı',
  failure: 'Metin seçildi. Ctrl+C veya ⌘C ile kopyala.',
  start: 'Adım adım dene',
  preview: 'Çalışma alanını keşfet',
  zoom: 'Ekran görüntüsünü büyüt',
  views: ['Kanban', 'Belgeler', 'Inbox', 'Canvas'],
  alt: {
    board:
      'Trailbook panosunda Offline trail maps kartı In progress sütununda. Dört işten ikisi tamamlanmış.',
    documents: 'Documents bölümünde on dosya var. Kenar menüde Roadmaps ve Build from docs görünüyor.',
    capture:
      'Panonun üzerinde açılan Quick note penceresindeki tek alanda fikrin başlığı ve ayrıntıları yazıyor.',
    inbox:
      'Inbox’taki üç fikrin her birinde kopyalama simgesi, Add to board ve Plan idea düğmeleri bulunuyor.',
    reference: 'Açık notun üstünde Copy reference ve Agent prompt yan yana duruyor.',
    canvas:
      'Kayıtlı rota, harita ve günlük olarak iki kola ayrılıyor. İki kol da yürüyüşü dışa aktarma adımına bağlanıyor.',
  },
  guide: 'Uygulamalı rehber',
  walk: 'Çevrimdışı haritaları planla.',
  intro:
    'Örnek yürüyüş uygulamamız Trailbook’un on belgesiyle başla. Bir yürüyüşçünün fikrini çevrimdışı harita planına ekleyeceğiz. Başlangıç arşivini çıkar ve terminalde Trailbook klasörüne gir.',
  starter: 'Başlangıç dosyaları',
  finished: 'Hazır örnek',
  step: 'Adım',
  steps: [
    [
      'documents',
      'Mevcut yol haritasını bul',
      '<code>Trailbook/</code> klasöründe <code>npx soloslate</code> çalıştır. Tarayıcı açılmazsa terminaldeki yerel bağlantıya git. <strong>Roadmaps</strong> bölümünden <code>.planning/ROADMAP.md</code> dosyasını aç.',
      '<kbd>Ctrl</kbd> + <kbd>K</kbd> veya <kbd>⌘</kbd> + <kbd>K</kbd> ile <strong>Offline</strong> ara. Arama, belge başlıklarına ve dosya yollarına bakar.',
    ],
    [
      'board',
      'Belgelerden pano oluştur',
      'Kenar menüden <strong>Build from docs</strong> seç. <strong>Offline trail maps</strong> kartı eksikse <strong>Documents</strong> bölümünden belgeyi aç ve <strong>Add to board</strong> ile panoya ekle. Kartı <strong>In progress</strong> sütununa sürükle.',
      'Editöründe <code>docs/Plans/Offline.md</code> içindeki “Save tiles locally” satırını tamamlandı olarak işaretle. Kaydedince karttaki ilerleme 2/4’ten 3/4’e çıkar.</p><p><strong>Edit card</strong> penceresinde <strong>Labels</strong> alanına <code>#priority/high #size/m</code> yaz. Etiketleri boşluk veya virgülle ayır. # işareti isteğe bağlı. Kaydet ve panoyu filtrelemek için bir etikete tıkla. Filtreyi kaldırmak için tekrar tıkla.',
    ],
    [
      'capture',
      'Aklına gelen fikri kaydet',
      '<kbd>N</kbd> tuşuna bas ve <strong>Quick note</strong> alanına şu iki satırı yaz. İlk satır geçici başlık olur. Dosya adı tarih ve rastgele bir kimlikten oluşur.',
      '<kbd>Ctrl</kbd> + <kbd>Enter</kbd> veya <kbd>⌘</kbd> + <kbd>Enter</kbd> ile kaydet. Markdown dosyanı <strong>Inbox</strong> içinde bulabilirsin.',
    ],
    [
      'reference',
      'Notu sohbetinde kullan',
      'Yeni notu açıp <strong>Copy reference</strong> seç. Kopyalanan dosya yolunu agent’ınla devam eden sohbetindeki bir cümleye yapıştır.',
      'Hazır bir istek için <strong>Agent prompt</strong> ve ardından <strong>Copy prompt</strong> kullan. SoloSlate agent çalıştırmaz. Metni nereye yapıştıracağına sen karar verirsin.',
    ],
    [
      'inbox',
      'Fikri plana bağla',
      '<strong>Inbox</strong> içinde <strong>Plan idea</strong> seç. <code>docs/Plans/Offline.md</code> dosyasını seçip <strong>Save changes</strong> ile kaydet. Artık notun mevcut plana bağlı. Tekrar açmak için <strong>Planned</strong> sekmesine git.',
      'Uygun bir plan yoksa bağlantıyı boş bırakıp adımları doğrudan nota yazabilirsin. Dosyan aynı yerde kalır.',
    ],
    [
      'canvas',
      'Çevrimdışı akışı çiz',
      '<strong>Create canvas</strong> ile <strong>On the trail</strong> adlı bir diyagram oluştur. <strong>Add file</strong> ile <strong>Saved routes</strong> ve <strong>Offline trail maps</strong> belgelerini ekle. Bağlamak için sırayla iki kutunun bağlantı simgelerine tıkla.',
      'Kutuları başlıklarından sürükle. <strong>Add text</strong> ile “Uçak modunda rotayı takip edebiliyor muyuz?” sorusunu ekle. Tüm diyagramı hazır örnekte görebilirsin.',
    ],
  ],
  example:
    'Çevrimdışı harita planını güncellemeden önce .soloslate/Inbox/2026-12-19-a3f8c21e.md hakkında neleri netleştirelim?',
  faq: 'Kendi projende kullanırken',
  answers: [
    [
      'Diskte neler değişir?',
      'Belgelere göz atmak dosyalarını değiştirmez. Her pano <code>.soloslate/Boards/</code> altında sütunları ve bağlantıları içeren bir Markdown dosyasıdır. Diyagramlar <code>.soloslate/Canvases/</code> altında JSON Canvas biçiminde, notlar <code>.soloslate/Inbox/</code> altında saklanır. Paylaşmak istediklerini Git’e ekleyebilir veya <code>/.soloslate/</code> klasörünü hariç tutabilirsin. Eski sürümden geçerken <code>npx soloslate migrate --dry-run</code> ile değişiklikleri onaylamadan önce inceleyebilirsin.',
    ],
    [
      'Agent skill’lerini nasıl kurarım?',
      'Projende <code>npx soloslate skill</code> çalıştır. Dört rehber <code>.agents/skills/</code> klasörüne kurulur. Başlangıç panosu da istiyorsan <code>npx soloslate init --skill</code> kullan. Uyumlu bir agent oturumunda şunu dene. “$soloslate ile bekleyen fikirleri benimle değerlendir. Planı değiştirmeden önce kapsamı sor.”',
    ],
    [
      'Obsidian ile kullanabilir miyim?',
      'Proje kökünü kasa olarak aç. Her iki uygulama aynı Markdown ve JSON Canvas dosyalarını okur. Obsidian noktayla başlayan <code>.soloslate/</code> gibi klasörleri gizleyebilir. SoloSlate basit wiki bağlantılarını, dosya ve metin düğümlerini ve aralarındaki bağlantıları destekler. Eklentilere özel görünümler farklı olabilir.',
    ],
    [
      'Bir belgem neden görünmüyor?',
      'Doğru dizinden başladığını kontrol et. Arama başlık ve dosya yoluna bakar. .gitignore kurallarını, sembolik bağlantıları ve 2 MiB sınırını kontrol et. Uyarılar ve bozuk bağlantılar için <code>npx soloslate check</code> çalıştır.',
    ],
    [
      'Sunucu nerede çalışıyor?',
      'SoloSlate kendi bilgisayarında terminaldeki yerel adreste çalışır. Editörün veya agent’ın dosyaları değiştirdiğinde tarayıcı güncellenir. Durdurmak için terminalde Ctrl+C kullan. Aynı dosya başka bir yerde değiştiyse taslağını kopyala, dosyayı tekrar aç ve değişiklikleri birleştir.',
    ],
  ],
  top: 'Başa dön',
}
