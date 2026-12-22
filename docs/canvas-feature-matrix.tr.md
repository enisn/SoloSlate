# Obsidian Canvas ve SoloSlate özellik matrisi

22 Aralık 2026 · SoloSlate 0.8.0 · [Kullanım kılavuzu](usage.md#navigate-and-undo-on-a-canvas)

**Bağlantı etiketleri destekleniyor.** [JSON Canvas 1.0](https://jsoncanvas.org/spec/1.0/#edges) her bağlantıda isteğe bağlı bir `label` metni tanımlıyor. Çizgiye çift tıkla veya ortasındaki kaleme ya da etikete bas. `Enter` veya alanın dışına tıklama kaydeder. SoloSlate’te `Esc` iptal eder. Alanı boş kaydetmek yalnızca etiketi kaldırır. Yanındaki **×** bağlantıyı siler. Dosya dönüştürmeye gerek yok.

## Matris nasıl okunur?

82 satırın **31 tanesi hazır**, **18 tanesi kısmen destekleniyor**, **33 tanesi henüz yok**.

[Obsidian’ın Canvas kılavuzundaki](https://obsidian.md/help/plugins/canvas) masaüstü ve mobil işlemlerle [resmî ipuçlarındaki](https://obsidian.md/canvas#protips) kullanım yolları, birlikte geliştirilebilecek işler halinde gruplandı. Buradaki kart, Canvas üzerindeki düğümdür. Topluluk eklentileri kapsam dışı.

- **Var** ile belirtilen işlem bugün kullanılabiliyor. **Kısmi** satırlarında son sütun eksik parçayı gösteriyor. **Yok** işlemin henüz sunulmadığını gösteriyor.
- **S** küçük ve yerel bir değişiklik, **M** birkaç etkileşimin birlikte geliştirilmesi, **L** yeni bir alt sistem veya birden fazla dosyayı etkileyen iş, **XL** ayrı araştırma ve prototip gerektiren kapsam anlamına geliyor. **—** ek iş gerekmiyor.
- Efor, belirtilen ön koşullar hazırken uygulama ve testler için göreli bir tahmin. Aynı altyapıya dayanan satırların eforları doğrudan toplanamaz. **Koşullu** satırlarda hangi sonucun garanti edilemeyeceği açıklanıyor. Diğer satırlar mevcut mimaride yapılabilir.

## 1. Bağlantılar

[JSON Canvas bağlantı alanları](https://jsoncanvas.org/spec/1.0/#edges) etiket, renk, iki uçtaki kart, kenar ve ok tipini saklayabiliyor. Bu bölüm için özel bir dosya uzantısı gerekmiyor.

| Kod | İşlem | Durum | Efor | SoloSlate’te bugün ve kalan iş |
| --- | --- | --- | --- | --- |
| B01 | Kenardan sürükleyerek karta veya gruba bağlama | Var | — | Dört kenardan başlanabilir. Hedef kenarı seçilebilir. Klavyeyle iki kartın bağlantı düğmeleri de kullanılabilir. |
| B02 | Çift tıklayarak etiket ekleme, değiştirme ve kaldırma | Var | — | Tek satırlı düzenleyici, geri alma ve dışa aktarım desteği var. Boş kayıt bağlantıyı korur. |
| B03 | Bağlantıyı silme | Var | — | Etiketin yanındaki ayrı × düğmesi kullanılır. |
| B04 | Çizgiyi seçme, sağ tık menüsü ve silme tuşu | Kısmi | S | Çizgiye tıklayarak seçme, araç çubuğu ve silme tuşu var. Sağ tık menüsü yok. |
| B05 | Bir ucu başka karta veya kenara taşıma, boşa bırakarak ayırma | Kısmi | S | İki uç da sürüklenebilir. Boşa bırakma mevcut çizgiyi korur. Silmek için × kullanılabilir. |
| B06 | Yeni çizgiyi boşluğa bırakıp bağlı kart oluşturma | Var | — | Boşluğa bırakınca Markdown kartı açılır. Kaydetme ve geri alma bağlantıyı da kapsar. |
| B07 | Bağlantıyı takip edip karşı karta gitme | Yok | S | Tıklanan uca göre karşı kartı bulup görünümün merkezine taşıma. |
| B08 | Oksuz, tek yönlü, çift yönlü bağlantı ve yön değiştirme | Var | — | Çizgiye tıklayıp ileri, geri, çift yön veya oksuz seçilebilir. |
| B09 | Çizgi rengini seçme, özel renk verme ve sıfırlama | Var | — | Hazır renkler, özel renk seçici ve varsayılana dönüş var. |

## 2. Kartlar ve notlar

[JSON Canvas düğümleri](https://jsoncanvas.org/spec/1.0/#nodes) içinde metin doğrudan saklanır. Dosya kartı ise asıl belgeye giden yolu taşır. Bu ayrım düzenleme ve geri alma açısından önemli.

| Kod | İşlem | Durum | Efor | SoloSlate’te bugün ve kalan iş |
| --- | --- | --- | --- | --- |
| K01 | Canvas oluşturma ve var olan dosyayı açma | Var | — | Yeni dosyalar `.soloslate/Canvases/` altında oluşur. Projede keşfedilen diğer Canvas dosyaları yerinde açılır. |
| K02 | Komut paleti, kenar çubuğu veya klasör menüsünden konum seçerek oluşturma | Kısmi | M | Oluşturma komutu var. Hedef klasör seçimi SoloSlate’in çalışma alanı kuralıyla birlikte ele alınmalı. |
| K03 | Boşluğa çift tıklama veya araç çubuğundan metin kartı ekleme | Var | — | Çift tıklama imlecin konumunda doğrudan Markdown düzenleyicisini açar. |
| K04 | Markdown, bağlantı ve kod bloklarıyla metin kartını yerinde düzenleme | Var | — | Çift tıklama, yazma ve önizleme var. Kaydetme açık bir işlem, Esc taslağı bırakır. |
| K05 | Araç çubuğundan sürükleyerek veya sağ tıkla konum seçerek ekleme | Yok | M | K03’ün konum hesabı diğer kart türlerine ve menüye taşınabilir. |
| K06 | Projedeki notu dosya kartı olarak ekleme ve başka notla değiştirme | Var | — | Add file ve Edit node belge seçicisini kullanır. |
| K07 | Dosya kartında notun içeriğini okuma | Kısmi | M | Başlık ve yol gösteriliyor. Belge okuyucuda açılıyor. Kart içinde önizleme ve büyük belgeler için yükleme sınırı gerekli. |
| K08 | Dosya kartında çift tıklayarak asıl notu düzenleme | Yok | L | K07 ile aynı görünümde belge sürümünü kontrol ederek kaydetmek gerekir. Canvas geçmişi tek başına belgeyi geri alamaz. |
| K09 | Notu başlık veya blokla sınırlama | Yok | M | K07 üzerinde `subpath` değerini başlık veya blok kimliğine çözümlemek ve bulunamayan bölümü göstermek gerekir. |
| K10 | Metin kartını Markdown dosyasına dönüştürme | Yok | L | Dosyayı oluşturma ve kartı aynı kimlikle dosya kartına dönüştürme birlikte güvenli olmalı. Geri bağlantı dizini ayrıca gerekir. |
| K11 | Panodan metin yapıştırarak kart oluşturma | Yok | S | Odak bir yazı alanında değilken metni yeni kart taslağına aktarma. |
| K12 | Proje ağacından notları sürükleyip bırakma | Yok | M | Dosya yolunu proje içinden doğrulayıp bırakılan konumda kart oluşturma. |
| K13 | Klasör bırakarak dosyaları topluca ekleme | Yok | L | K12’ye ek olarak dosya sayısı sınırı, yerleşim önizlemesi ve tek adımda geri alma gerekir. |
| K14 | Dış uygulamadan dosya bırakma ve tanınmayan dosyaları ekleme | Yok | L | **Koşullu.** Proje dışındaki bir yolu doğrudan açmak yerine kullanıcı tarafından seçilen içeriği projeye aktarma ve ad çakışmalarını çözme gerekir. |
| K15 | Kartı ve ona bağlı çizgileri kaldırma | Var | — | Edit node üzerinden onayla silinir. Hızlı ve toplu silme S05’te. |

## 3. Medya, web ve gömülü içerik

[Obsidian’ın dosya türleri](https://obsidian.md/help/file-formats), [Bases görünümleri](https://obsidian.md/help/bases) ve [nota Canvas gömme](https://obsidian.md/help/embeds) ayrı görüntüleme yetenekleri gerektirir. JSON Canvas, dosya veya URL referansını taşır.

| Kod | İşlem | Durum | Efor | SoloSlate’te bugün ve kalan iş |
| --- | --- | --- | --- | --- |
| M01 | Görsel ekleme, önizleme ve başka görselle değiştirme | Yok | L | İzin verilen yerel dosyalar için medya seçici, güvenli sunum ve boyut sınırı gerekir. G05 de bundan yararlanır. |
| M02 | PDF kartı | Yok | L | Yerel dosya sunumu, sayfa görüntüleme ve kart içi kaydırma gerekir. |
| M03 | Ses ve video oynatma | Yok | L | **Koşullu.** M01 üzerine oynatıcı eklenebilir. Destek tarayıcıya ve kodeğe bağlı. |
| M04 | Web kartı oluşturma, URL değiştirme, kopyalama ve tarayıcıda açma | Kısmi | M | Mevcut `link` kartı URL’yi metin olarak gösteriyor. Güvenli URL doğrulaması ve işlemler gerekli. |
| M05 | URL’yi sürükleyerek veya yapıştırarak web kartı oluşturma | Yok | S | M04 ile ortak URL doğrulaması, K11 ile ortak pano yönetimi. |
| M06 | Etkileşimli web sayfası, YouTube ve yeniden yükleme | Yok | L | **Koşullu.** Yalnızca izin veren sağlayıcılar gömülebilir. [Site politikası](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/frame-ancestors) engellerse dışarıda açma gerekir. SoloSlate’in içerik güvenliği politikası da gözden geçirilmeli. |
| M07 | Bases kartı, varsayılan görünüm ve görünüm sabitleme | Yok | XL | **Koşullu.** `.base` yolu saklanabilir. Sorgular, formüller ve görünüm motoru için ayrı uygulama gerekir. Tüm Obsidian davranışları JSON Canvas üzerinden elde edilemez. |
| M08 | Markdown notuna Canvas önizlemesi gömme | Yok | M | `![[Dosya.canvas]]` için salt okunur, şekil odaklı önizleme üretilebilir. |
| M09 | Canvas içine başka bir Canvas gömme | Yok | L | M08’in çizimini kullanabilir. Döngüsel referansları ve aşırı derinliği sınırlamak gerekir. |

## 4. Seçim, taşıma ve yerleşim

[Obsidian’daki seçim ve yerleşim işlemlerinde](https://obsidian.md/help/plugins/canvas) seçim geçicidir. Son konum ve boyutlar mevcut JSON alanlarına yazılabilir. Bir toplu işlem tek geri alma adımı olmalı.

| Kod | İşlem | Durum | Efor | SoloSlate’te bugün ve kalan iş |
| --- | --- | --- | --- | --- |
| S01 | Tek kart seçimi, seçim araçları ve öne alma | Kısmi | S | Tıklama veya Enter ile seçim ve seçim araçları var. Kart otomatik olarak öne taşınmaz. |
| S02 | Dikdörtgenle seçim, Shift ile seçime ekleme veya çıkarma | Var | — | Shift ile tıklama veya boş zeminden dikdörtgen çizme seçimi değiştirir. |
| S03 | Ctrl/Cmd+A ile tüm kartları seçme | Var | — | Düzenleyici dışında tüm kartlar seçilir. |
| S04 | Birden fazla kartı birlikte taşıma | Var | — | Seçili bir kartı sürükleyince tüm seçim birlikte taşınır. |
| S05 | Seçimi menüden, araç çubuğundan veya silme tuşuyla kaldırma | Kısmi | S | Araç çubuğu, Delete ve Backspace var. Sağ tık menüsü yok. |
| S06 | Alt/Option ile sürükleyerek çoğaltma | Var | — | Alt ile sürükleme veya Ctrl/Cmd+D iç bağlantıları da çoğaltır. |
| S07 | Seçili kart ve bağlantılara topluca renk verme | Yok | S | S02 ve B04 sonrasında seçimin tamamına aynı renk uygulanabilir. |
| D01 | Tek kartı sürükleyerek taşıma | Var | — | Taşıma ölçeğe göre hesaplanır. Esc sürüklemeyi iptal eder. |
| D02 | Dört köşeden boyutlandırma ve sayısal ölçü girme | Var | — | Karşı köşe sabit kalır. Boyutlar sürükleme sırasında görünür. |
| D03 | Kenar boyunca tek eksende boyutlandırma | Yok | M | Kenar ortasındaki bağlantı tutamaçları için ayrı tıklama alanı korunmalı. |
| D04 | Shift ile eksen kilidi ve boyutlandırırken oran koruma | Yok | S | Taşıma ve boyut hesabına birer kısıt eklenebilir. |
| D05 | İçeriğe göre akıllı boyutlandırma | Yok | M | Markdown ölçümü, uzun satırlar ve elle belirlenen boyutlar hesaba katılmalı. |
| D06 | Izgaraya oturtma ve Space ile geçici olarak kapatma | Var | — | Snap to grid ile açılır. Sürüklerken Space geçici olarak kapatır. |
| D07 | Yakın kartlara hizalanma, kılavuzlar ve Space ile serbest hareket | Kısmi | S | Snap to cards ile kenar ve merkezlere oturtma var. Yardımcı hizalama çizgileri yok. |
| D08 | Seçilen kart içinde kaydırma | Kısmi | M | Kart içeriği ile Canvas arasında seçim tabanlı tekerlek yönlendirmesi gerekiyor. S01 ve N03 ile ilişkili. |
| D09 | Kart veya grup rengi, özel renk ve rengi kaldırma | Var | — | Tek düğümde hazır renkler, hex ve varsayılan renk destekleniyor. |
| H01 | Sol, orta, sağ, üst, merkez ve alt hizalama | Var | — | Arrange menüsünde altı hizalama seçeneği var. |
| H02 | Satır, sütun veya ızgara halinde dizme | Yok | M | S02 sonrasında farklı kart boyutları için sıra ve aralık kuralı gerekir. |
| H03 | Yatay veya dikey boşlukları eşitleme | Var | — | En az üç kart seçildiğinde Arrange menüsünden boşluklar eşitlenir. |
| H04 | Seçimin tüm genişliğine veya yüksekliğine yayma | Yok | S | Kartların konum ve boyutlarını seçim sınırlarıyla eşleme. |

## 5. Gruplar

[JSON Canvas grup tanımı](https://jsoncanvas.org/spec/1.0/#group) başlık ve arka plan alanlarını içerir. Standartta üye kimliklerinin tutulduğu bir alan yok. Bu nedenle birlikte taşıma için kartların grup sınırları içindeki konumu kullanılabilir.

| Kod | İşlem | Durum | Efor | SoloSlate’te bugün ve kalan iş |
| --- | --- | --- | --- | --- |
| G01 | Var olan grup çerçevesini görme, taşıma ve boyutlandırma | Var | — | Grup adı gösterilir. Çerçeve tek düğüm olarak hareket eder. İçerik hareketi G04’te. |
| G02 | Boş grup çizme veya seçili kartları gruplama | Kısmi | S | Group ile boş grup veya seçimden grup oluşturulur. Boş grubu oluştururken boyut çizme yok. |
| G03 | Grup adını çift tıklayarak değiştirme | Var | — | Başlığa tıklayıp adı düzenle. Enter kaydeder, Esc iptal eder. |
| G04 | Gruba kart ekleme, iç içe gruplar ve içeriği birlikte taşıma | Var | — | Grup başlığını sürüklerken tamamen içerideki kartlar ve iç gruplar birlikte taşınır. |
| G05 | Arka plan görseli ekleme, değiştirme, kaldırma ve ölçekleme | Yok | M | M01 sonrasında `background` ve `backgroundStyle` ile doldurma, oran koruma ve döşeme yapılabilir. |

## 6. Gezinme, ayarlar ve geçmiş

[Obsidian gezinme ve ayar komutlarının](https://obsidian.md/help/plugins/canvas) çoğu yalnızca görünümü etkiler. Bu tercihler için Canvas dosyasını değiştirmeye gerek yok.

| Kod | İşlem | Durum | Efor | SoloSlate’te bugün ve kalan iş |
| --- | --- | --- | --- | --- |
| N01 | Boş zemini sürükleyerek gezinme | Var | — | Sol tuşla sürükleme görünümü kaydırır. |
| N02 | Space ve sürükleme, orta veya sağ fare tuşuyla gezinme | Kısmi | S | Space ile sürükleme var. Orta ve sağ tuşla kaydırma yok. |
| N03 | Tekerlekle dikey, Shift ile yatay kaydırma | Yok | M | Kart içi kaydırma ve dokunmatik yüzey hareketleriyle uyumlu olmalı. |
| N04 | İmleç merkezli yakınlaştırma, uzaklaştırma ve düğmeler | Var | — | Alt, Ctrl veya Cmd ile tekerlek ve +/− düğmeleri var. Canvas üzerinde bu tekerlek hareketi tarayıcının ölçeğini değiştirmez. |
| N05 | Space ve tekerlekle yakınlaştırma | Var | — | Space basılıyken tekerlek imleç merkezli yakınlaştırır. |
| N06 | Seçime sığdırma ve Shift+2 | Var | — | Seçim araç çubuğundaki düğme veya Shift+2 ile seçim görünür alana sığar. |
| N07 | Tümünü sığdırma ve Shift+1 | Var | — | Fit canvas ve Shift+1 kullanılabilir. |
| N08 | Yakınlaştırmayı %100’e sıfırlama | Yok | S | Görünüm merkezini koruyarak ölçeği sıfırlama. |
| N09 | Listeden gruba atlama | Yok | S | Kayıtlı grup adlarını listeleyip seçilen grubu ortalama. |
| N10 | Geri alma ve yineleme | Var | — | Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z, Ctrl/Cmd+Y ve düğmeler var. Son 50 adım tutulur. Çıkış, yenileme veya dışarıdan dosya değişikliği geçmişi sıfırlar. |
| N11 | Salt okunur düzenleme kilidi | Var | — | Editing düğmesi düzenlemeyi kilitler. Kilit açık görünüme özeldir, yeniden yüklemede sıfırlanır. |
| N12 | Canvas kısayol yardım paneli | Yok | S | Etkin komutlar platforma uygun kısayollarla gösterilebilir. |

## 7. Dışa aktarım ve mobil kullanım

[Obsidian’ın masaüstü PNG seçenekleri ve mobil hareketleri](https://obsidian.md/help/plugins/canvas) ayrı değerlendirildi. Obsidian mobilde PNG dışa aktarımı sunmuyor. SoloSlate’in [anlık görüntü çıktıları](usage.md) HTML, PDF ve PNG’yi kapsıyor.

| Kod | İşlem | Durum | Efor | SoloSlate’te bugün ve kalan iş |
| --- | --- | --- | --- | --- |
| E01 | Tüm Canvas’ı PNG olarak indirme | Kısmi | M | Diyagram, başlık ve listeyle birlikte dışa aktarılır. Yalnızca diyagramı içeren seçenek gerekli. |
| E02 | Yalnızca görünür alanı PNG olarak indirme | Yok | M | E01 ile birlikte güncel görünümün konumunu ve ölçeğini dışa aktarıcıya iletme. |
| E03 | PNG çözünürlüğü seçme ve boyut tahmini | Yok | M | Ölçek seçimi, piksel ölçüleri ve bellek sınırı kontrolü gerekir. |
| E04 | Gizlilik modunda metinleri gizleme | Yok | M | Kart, etiket, yol ve başlık dahil tüm metinler çıkarılmalı. Görsellerin içindeki yazılar ayrıca değerlendirilir. |
| E05 | Çıktıda logo gösterme veya gizleme | Yok | S | E01 üzerinde isteğe bağlı SoloSlate logosu uygulanabilir. |
| T01 | Dokunarak kaydırma ve iki parmakla yakınlaştırma | Kısmi | M | Tek işaretçiyle gezinme ve ölçek düğmeleri var. İki dokunuşu izleyip kart sürüklemesiyle çakışmayı önlemek gerekir. |
| T02 | Boşluğa uzun basarak kart, not, medya, web veya grup ekleme | Yok | M | Masaüstü komutları paylaşılabilir. Medya, web ve grup seçenekleri ilgili özellikler tamamlandıkça açılabilir. |
| T03 | Dokunarak seçme, kart araç çubuğu ve uzun basma menüsü | Kısmi | M | Doğrudan düzenleme düğmeleri var. Seçime bağlı silme, renk, çoğaltma, dönüştürme ve odaklama için S01 gerekli. |
| T04 | Basılı tutarak taşıma ve kenarlardan boyutlandırma | Kısmi | M | Sürükleme ve köşeler var. Uzun basma, kaydırma ve kenar tutamaçları ayrıştırılmalı. |
| T05 | Dokunarak bağlama, etiketleme, yön değiştirme ve bağlantıyı takip etme | Kısmi | M | Kenar tutamaçları, kalem, × ve yön işlemleri var. Uzun basma menüsü ve bağlantıyı takip etme eksik. |
| T06 | Bağlantıyı boşluğa bırakıp kart veya not seçme | Kısmi | S | Yeni bir metin kartı açılıyor. Not seçimi menüsü yok. |
| T07 | Mobil grup oluşturma, yeniden adlandırma ve içeriği taşıma | Kısmi | M | Grup araçları var. Uzun basma ve mobil klavye akışı ayrıca ele alınmalı. |

## Değerlendirmenin sınırları

SoloSlate karşılaştırması [Canvas editörü](../src/Canvas.jsx), [dosya doğrulaması](../server/formats.js), [proje kayıt işlemleri](../server/project.js), [keşif kuralları](../server/discovery.js), [HTTP sunucusu](../server/http.js), [dışa aktarım](../server/snapshot-views.js) ve [tarayıcı senaryolarına](../tests/browser.js) dayanıyor. Yeni etiket akışı Chromium’da geçici çalışma alanında sınandı. Obsidian uygulamasında karşılıklı dosya kaydı ve fiziksel mobil cihaz testi yapılmadı. Eforlar uygulama öncesi teknik tahminlerdir.
