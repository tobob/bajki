/**
 * Bob the pheasant's first-run intro: THE script (one file, every language). Bob (pastelki personas/personas.json,
 * `bob`: proud, polite, a bit scatterbrained; short lines; his mistakes are corrected in the same line) shows the
 * grown-up the reader, one control at a time, with a spotlight on the real control.
 *
 * pl and en are the originals (spoken: assets/voice/bob/<lang>/<step>.m4a, made by tools/voice/build.sh from these
 * very lines); the other languages are translated from en and only shown in his speech bubble.
 * {read} {start} {goodnight}: the reader's own button labels in that language (content/ui.json), so Bob always
 * names the button the way it is written on screen.
 * STATUS: draft, waiting for Bob's (the human's) approval, per Pastelki rules. No em dash anywhere.
 * Approved by Bob: hello/swipe/bye (2026-12-17); the new double-tap `swipe` line and its pl/en recordings (2026-12-19).
 */

/** where the step happens and what it points at */
export type Target =
  | 'none' // no spotlight (Bob in the middle)
  | 'shelf' // the first group of stories in the library
  | 'read' // the first story's "Read" button
  | 'start' // the cover's "Start reading" button
  | 'text' // the text card of a page
  | 'next' // the next-page arrow
  | 'prev' // the previous-page arrow
  | 'picture' // the moving picture
  | 'night' // the night-mode switch
  | 'music' // the music switch
  | 'hide' // the hide-the-menu arrow
  | 'show' // the round show-the-menu button (in the empty strip while the bar is hidden; e2e checks its place)
  | 'goodnight' // the "Goodnight" card at the end
  | 'facts' // the true-facts button at the end
  | 'home' // the back-to-all-stories button
  | 'replay'; // the "How to read, with Bob" button in the library

/** what Bob does meanwhile (engine moods and moves) */
export type Act = 'proud' | 'talk' | 'joy' | 'oops' | 'trip' | 'yawn' | 'bow' | 'point';

export type Place = 'library' | 'cover' | 'page' | 'end';

export interface Step {
  id: LineId;
  at: Place;
  target: Target;
  act: Act;
  /** the reader page this step wants (1 = first page) */
  page?: number;
}

export const STEPS: Step[] = [
  { id: 'hello', at: 'library', target: 'none', act: 'proud' },
  { id: 'shelf', at: 'library', target: 'shelf', act: 'point' },
  { id: 'pick', at: 'library', target: 'read', act: 'joy' },
  { id: 'cover', at: 'cover', target: 'start', act: 'point' },
  { id: 'read', at: 'page', page: 1, target: 'text', act: 'talk' },
  { id: 'arrows', at: 'page', page: 1, target: 'next', act: 'oops' },
  { id: 'trip', at: 'page', page: 2, target: 'next', act: 'trip' },
  { id: 'swipe', at: 'page', page: 2, target: 'picture', act: 'point' },
  { id: 'night', at: 'page', page: 2, target: 'night', act: 'yawn' },
  { id: 'music', at: 'page', page: 2, target: 'music', act: 'talk' },
  { id: 'hide', at: 'page', page: 2, target: 'hide', act: 'point' },
  { id: 'end', at: 'end', target: 'goodnight', act: 'yawn' },
  { id: 'facts', at: 'end', target: 'facts', act: 'proud' },
  { id: 'home', at: 'end', target: 'home', act: 'bow' },
  { id: 'bye', at: 'library', target: 'replay', act: 'joy' },
];

export type LineId = 'hello' | 'shelf' | 'pick' | 'cover' | 'read' | 'arrows' | 'trip' | 'swipe' | 'night' | 'music' | 'hide' | 'end' | 'facts' | 'home' | 'bye';

/** the bubble's own buttons */
export interface TourUi { next: string; skip: string; done: string; replay: string; name: string }

export type Lines = Record<LineId, string> & { ui: TourUi };

export const LINES: Record<string, Lines> = {
  pl: {
    hello: 'Ojej, za blisko! Już się cofam. Ja, bażant Bob, pokażę Ci, jak czytać te bajki.',
    shelf: 'Tu mieszkają wszystkie bajki. Poukładałem je w grupy, jak na półce.',
    pick: 'Stuknij „{read}”, a bajka się otworzy. O, ta jest o mnie!',
    cover: 'To okładka. „{start}” otwiera pierwszą stronę.',
    read: 'Ty czytasz tekst na głos, a dziecko ogląda obrazek.',
    arrows: 'Strzałka w lewo przewraca stronę dalej. Eee… w prawo! Sprawdzałem, czy uważasz.',
    trip: 'Ups! Potknąłem się o strzałkę i przewróciłem stronę. Tak miało być!',
    swipe: 'Możesz też przesunąć palcem po obrazku. Albo stuknąć w niego dwa razy. Ja wolę ogonem!',
    night: 'Księżyc włącza tryb nocny, ekran robi się ciemniejszy. Aaaach… przepraszam, ziewnąłem.',
    music: 'Nutka włącza i wyłącza cichą muzykę.',
    hide: 'Ta strzałka chowa menu. Zostaje sam obrazek i tekst.',
    end: 'Każda bajka kończy się słowem „{goodnight}”. Wtedy czas spać. Mnie też.',
    facts: 'Tu są prawdziwe fakty z bajki. Sprawdzone, dla dorosłych.',
    home: 'A tędy wracasz do wszystkich bajek. Ja tędy przyszedłem!',
    bye: 'Stuknij tutaj, jeśli chcesz mnie znowu zobaczyć. Miłego czytania! Kłaniam się nisko.',
    ui: { next: 'Dalej', skip: 'Pomiń', done: 'Gotowe', replay: 'Jak czytać? Pokaże bażant Bob', name: 'bażant Bob' },
  },
  en: {
    hello: 'Oops, too close! Backing up. I, Bob the pheasant, will show you how to read these stories.',
    shelf: 'All the stories live here. I sorted them into groups, like on a shelf.',
    pick: 'Tap “{read}” and the story opens. Oh, this one is about me!',
    cover: 'This is the cover. “{start}” opens the first page.',
    read: 'You read the words aloud while your child watches the picture.',
    arrows: 'The left arrow turns to the next page. Erm… the right one! I was checking you were listening.',
    trip: 'Oops! I tripped over the arrow and turned the page. All part of the plan!',
    swipe: 'You can also swipe across the picture. Or tap it twice. I use my tail!',
    night: 'The moon switches on night mode, so the screen gets darker. Aaah… pardon me, I yawned.',
    music: 'The note turns the quiet music on and off.',
    hide: 'This arrow hides the menu. Only the picture and the words stay.',
    end: 'Every story ends with “{goodnight}”. Then it is time to sleep. For me too.',
    facts: 'Here are the true facts from the story. Checked, for grown-ups.',
    home: 'And this way takes you back to all the stories. That is how I got here!',
    bye: 'Tap here if you want to see me again. Happy reading! And now, a deep bow.',
    ui: { next: 'Next', skip: 'Skip', done: 'Done', replay: 'How to read? Bob the pheasant shows you', name: 'Bob the pheasant' },
  },
  de: {
    hello: 'Hoppla, zu nah! Ich gehe ein Stück zurück. Ich, Fasan Bob, zeige dir, wie man diese Geschichten liest.',
    shelf: 'Hier wohnen alle Geschichten. Ich habe sie in Gruppen sortiert, wie im Regal.',
    pick: 'Tippe auf „{read}“, dann öffnet sich die Geschichte. Oh, in dieser bin ich!',
    cover: 'Das ist der Umschlag. „{start}“ öffnet die erste Seite.',
    read: 'Du liest den Text vor, und dein Kind schaut sich das Bild an.',
    arrows: 'Der linke Pfeil blättert weiter. Äh… der rechte! Ich wollte nur sehen, ob du aufpasst.',
    trip: 'Hoppla! Ich bin über den Pfeil gestolpert und habe umgeblättert. Genau so war es geplant!',
    swipe: 'Du kannst auch über das Bild wischen. Oder zweimal darauf tippen. Ich nehme meine Schwanzfedern!',
    night: 'Der Mond schaltet den Nachtmodus ein, der Bildschirm wird dunkler. Aaah… Verzeihung, ich habe gegähnt.',
    music: 'Die Note schaltet die leise Musik ein und aus.',
    hide: 'Dieser Pfeil blendet das Menü aus. Nur Bild und Text bleiben.',
    end: 'Jede Geschichte endet mit „{goodnight}“. Dann ist Schlafenszeit. Für mich auch.',
    facts: 'Hier sind die wahren Fakten aus der Geschichte. Geprüft, für Erwachsene.',
    home: 'Und hier geht es zurück zu allen Geschichten. So bin ich hergekommen!',
    bye: 'Tippe hier, wenn du mich wiedersehen willst. Viel Freude beim Lesen! Und jetzt eine tiefe Verbeugung.',
    ui: { next: 'Weiter', skip: 'Überspringen', done: 'Fertig', replay: 'Wie liest man? Fasan Bob zeigt es dir', name: 'Fasan Bob' },
  },
  es: {
    hello: '¡Uy, demasiado cerca! Ya me echo atrás. Yo, el faisán Bob, te enseño a leer estos cuentos.',
    shelf: 'Aquí viven todos los cuentos. Los ordené en grupos, como en una estantería.',
    pick: 'Toca «{read}» y el cuento se abre. ¡Oh, este es sobre mí!',
    cover: 'Esta es la portada. «{start}» abre la primera página.',
    read: 'Tú lees el texto en voz alta y tu peque mira la imagen.',
    arrows: 'La flecha izquierda pasa a la página siguiente. Eh… ¡la derecha! Solo comprobaba si prestabas atención.',
    trip: '¡Uy! Tropecé con la flecha y pasé la página. ¡Todo estaba planeado!',
    swipe: 'También puedes deslizar el dedo por la imagen. O tocarla dos veces. ¡Yo prefiero usar la cola!',
    night: 'La luna activa el modo noche y la pantalla se oscurece. Aaah… perdón, he bostezado.',
    music: 'La nota enciende y apaga la música suave.',
    hide: 'Esta flecha esconde el menú. Solo quedan la imagen y el texto.',
    end: 'Cada cuento termina con «{goodnight}». Entonces toca dormir. A mí también.',
    facts: 'Aquí están los datos reales del cuento. Comprobados, para adultos.',
    home: 'Y por aquí vuelves a todos los cuentos. ¡Así llegué yo!',
    bye: 'Toca aquí si quieres verme otra vez. ¡Feliz lectura! Y ahora, una gran reverencia.',
    ui: { next: 'Siguiente', skip: 'Saltar', done: 'Listo', replay: '¿Cómo leer? Te lo enseña el faisán Bob', name: 'el faisán Bob' },
  },
  fr: {
    hello: 'Oups, trop près ! Je recule. Moi, Bob le faisan, je vais te montrer comment lire ces histoires.',
    shelf: 'Toutes les histoires habitent ici. Je les ai rangées en groupes, comme sur une étagère.',
    pick: 'Touche « {read} » et l’histoire s’ouvre. Oh, celle-ci parle de moi !',
    cover: 'Voici la couverture. « {start} » ouvre la première page.',
    read: 'Tu lis le texte à voix haute, et ton enfant regarde l’image.',
    arrows: 'La flèche de gauche tourne la page. Euh… celle de droite ! Je vérifiais que tu suivais.',
    trip: 'Oups ! J’ai trébuché sur la flèche et tourné la page. C’était prévu !',
    swipe: 'Tu peux aussi glisser le doigt sur l’image. Ou la toucher deux fois. Moi, je préfère ma queue !',
    night: 'La lune active le mode nuit, l’écran devient plus sombre. Aaah… pardon, j’ai bâillé.',
    music: 'La note allume et éteint la musique douce.',
    hide: 'Cette flèche cache le menu. Il ne reste que l’image et le texte.',
    end: 'Chaque histoire se termine par « {goodnight} ». Ensuite, au lit. Moi aussi.',
    facts: 'Voici les vrais faits de l’histoire. Vérifiés, pour les adultes.',
    home: 'Et par ici, on revient à toutes les histoires. C’est par là que je suis arrivé !',
    bye: 'Touche ici si tu veux me revoir. Bonne lecture ! Et maintenant, une grande révérence.',
    ui: { next: 'Suivant', skip: 'Passer', done: 'Terminé', replay: 'Comment lire ? Bob le faisan te montre', name: 'Bob le faisan' },
  },
  it: {
    hello: 'Ops, troppo vicino! Faccio un passo indietro. Io, il fagiano Bob, ti mostro come leggere queste storie.',
    shelf: 'Qui abitano tutte le storie. Le ho messe in gruppi, come su uno scaffale.',
    pick: 'Tocca «{read}» e la storia si apre. Oh, questa parla di me!',
    cover: 'Questa è la copertina. «{start}» apre la prima pagina.',
    read: 'Tu leggi il testo ad alta voce e il tuo bambino guarda l’immagine.',
    arrows: 'La freccia a sinistra va alla pagina dopo. Ehm… quella a destra! Controllavo se stavi attento.',
    trip: 'Ops! Sono inciampato nella freccia e ho girato pagina. Era tutto previsto!',
    swipe: 'Puoi anche scorrere il dito sull’immagine. Oppure toccarla due volte. Io preferisco la coda!',
    night: 'La luna accende la modalità notte e lo schermo si scurisce. Aaah… scusa, ho sbadigliato.',
    music: 'La nota accende e spegne la musica tranquilla.',
    hide: 'Questa freccia nasconde il menu. Restano solo l’immagine e il testo.',
    end: 'Ogni storia finisce con «{goodnight}». Poi si va a dormire. Anch’io.',
    facts: 'Ecco i fatti veri della storia. Controllati, per gli adulti.',
    home: 'E da qui torni a tutte le storie. Io sono arrivato proprio da qui!',
    bye: 'Tocca qui se vuoi rivedermi. Buona lettura! E ora, un bell’inchino.',
    ui: { next: 'Avanti', skip: 'Salta', done: 'Fatto', replay: 'Come si legge? Te lo mostra il fagiano Bob', name: 'il fagiano Bob' },
  },
  pt: {
    hello: 'Ups, perto demais! Já me afasto. Eu, o faisão Bob, mostro-te como ler estas histórias.',
    shelf: 'Aqui moram todas as histórias. Arrumei-as em grupos, como numa estante.',
    pick: 'Toca em «{read}» e a história abre. Oh, esta é sobre mim!',
    cover: 'Esta é a capa. «{start}» abre a primeira página.',
    read: 'Tu lês o texto em voz alta e a criança vê a imagem.',
    arrows: 'A seta da esquerda passa à página seguinte. Hum… a da direita! Só estava a ver se estavas atento.',
    trip: 'Ups! Tropecei na seta e virei a página. Estava tudo planeado!',
    swipe: 'Também podes deslizar o dedo pela imagem. Ou tocar nela duas vezes. Eu prefiro usar a cauda!',
    night: 'A lua liga o modo noturno e o ecrã fica mais escuro. Aaah… desculpa, bocejei.',
    music: 'A nota liga e desliga a música suave.',
    hide: 'Esta seta esconde o menu. Ficam só a imagem e o texto.',
    end: 'Todas as histórias acabam com «{goodnight}». Depois é hora de dormir. Para mim também.',
    facts: 'Aqui estão os factos verdadeiros da história. Verificados, para adultos.',
    home: 'E por aqui voltas a todas as histórias. Foi por aqui que eu cheguei!',
    bye: 'Toca aqui se quiseres ver-me outra vez. Boas leituras! E agora, uma grande vénia.',
    ui: { next: 'Seguinte', skip: 'Saltar', done: 'Feito', replay: 'Como ler? O faisão Bob mostra-te', name: 'o faisão Bob' },
  },
  nl: {
    hello: 'Oeps, te dichtbij! Ik stap even terug. Ik, fazant Bob, laat je zien hoe je deze verhalen leest.',
    shelf: 'Hier wonen alle verhalen. Ik heb ze in groepjes gezet, net als op een plank.',
    pick: 'Tik op ‘{read}’ en het verhaal gaat open. O, deze gaat over mij!',
    cover: 'Dit is de voorkant. ‘{start}’ opent de eerste bladzijde.',
    read: 'Jij leest de tekst voor en je kind kijkt naar het plaatje.',
    arrows: 'De linkerpijl bladert verder. Eh… de rechter! Ik keek even of je oplette.',
    trip: 'Oeps! Ik struikelde over de pijl en sloeg de bladzijde om. Precies zoals gepland!',
    swipe: 'Je kunt ook over het plaatje vegen. Of er twee keer op tikken. Ik gebruik liever mijn staart!',
    night: 'De maan zet de nachtstand aan, het scherm wordt donkerder. Aaah… sorry, ik gaapte.',
    music: 'Het muzieknootje zet de zachte muziek aan en uit.',
    hide: 'Deze pijl verbergt het menu. Alleen het plaatje en de tekst blijven.',
    end: 'Elk verhaal eindigt met ‘{goodnight}’. Dan is het slaaptijd. Voor mij ook.',
    facts: 'Hier staan de echte feiten uit het verhaal. Gecontroleerd, voor volwassenen.',
    home: 'En hierlangs ga je terug naar alle verhalen. Zo ben ik hier gekomen!',
    bye: 'Tik hier als je me nog eens wilt zien. Veel leesplezier! En nu een diepe buiging.',
    ui: { next: 'Verder', skip: 'Overslaan', done: 'Klaar', replay: 'Hoe lees je? Fazant Bob laat het zien', name: 'fazant Bob' },
  },
  sv: {
    hello: 'Hoppsan, för nära! Jag backar lite. Jag, fasanen Bob, ska visa hur man läser de här sagorna.',
    shelf: 'Här bor alla sagor. Jag har sorterat dem i grupper, som på en hylla.',
    pick: 'Tryck på ”{read}” så öppnas sagan. Åh, den här handlar om mig!',
    cover: 'Det här är omslaget. ”{start}” öppnar första sidan.',
    read: 'Du läser texten högt medan barnet tittar på bilden.',
    arrows: 'Vänsterpilen bläddrar framåt. Öh… högerpilen! Jag kollade bara att du hängde med.',
    trip: 'Hoppsan! Jag snubblade på pilen och bläddrade. Precis som planerat!',
    swipe: 'Du kan också svepa över bilden. Eller trycka två gånger på den. Jag använder stjärten!',
    night: 'Månen slår på nattläget, skärmen blir mörkare. Aaah… förlåt, jag gäspade.',
    music: 'Noten slår på och av den lugna musiken.',
    hide: 'Den här pilen döljer menyn. Bara bilden och texten blir kvar.',
    end: 'Varje saga slutar med ”{goodnight}”. Sedan är det dags att sova. För mig också.',
    facts: 'Här är de sanna fakta från sagan. Kontrollerade, för vuxna.',
    home: 'Och den här vägen kommer du tillbaka till alla sagor. Det var så jag kom hit!',
    bye: 'Tryck här om du vill träffa mig igen. Trevlig läsning! Och nu en djup bugning.',
    ui: { next: 'Nästa', skip: 'Hoppa över', done: 'Klar', replay: 'Hur läser man? Fasanen Bob visar', name: 'fasanen Bob' },
  },
  tr: {
    hello: 'Aman, çok yakın! Hemen geri çekiliyorum. Ben Sülün Bob, bu masalların nasıl okunduğunu göstereceğim.',
    shelf: 'Bütün masallar burada yaşıyor. Onları bir raftaki gibi gruplara ayırdım.',
    pick: '“{read}” düğmesine dokun, masal açılır. Aa, bu masal benimle ilgili!',
    cover: 'Bu kapak. “{start}” ilk sayfayı açar.',
    read: 'Sen metni sesli okursun, çocuğun da resme bakar.',
    arrows: 'Sol ok sonraki sayfaya geçer. Şey… sağdaki! Dinliyor musun diye bakıyordum.',
    trip: 'Hop! Oka takıldım ve sayfayı çevirdim. Zaten öyle planlamıştım!',
    swipe: 'Parmağını resmin üzerinde kaydırabilirsin. Ya da ona iki kez dokunabilirsin. Ben kuyruğumu kullanırım!',
    night: 'Ay, gece modunu açar, ekran kararır. Aaah… pardon, esnedim.',
    music: 'Nota, sakin müziği açıp kapatır.',
    hide: 'Bu ok menüyü gizler. Yalnızca resim ve metin kalır.',
    end: 'Her masal “{goodnight}” ile biter. Sonra uyku vakti. Benim için de.',
    facts: 'Masaldaki gerçek bilgiler burada. Kontrol edilmiş, yetişkinler için.',
    home: 'Buradan da bütün masallara dönersin. Ben de buradan geldim!',
    bye: 'Beni yine görmek istersen buraya dokun. Keyifli okumalar! Ve şimdi, derin bir reverans.',
    ui: { next: 'İleri', skip: 'Geç', done: 'Tamam', replay: 'Nasıl okunur? Sülün Bob gösteriyor', name: 'Sülün Bob' },
  },
  ja: {
    hello: 'おっと、近すぎた！ちょっと下がります。キジのボブが、このお話の読み方を教えます。',
    shelf: 'ここにお話がぜんぶあります。本だなみたいに、グループに分けておきました。',
    pick: '「{read}」をタップすると、お話がひらきます。おっ、これはぼくのお話！',
    cover: 'これは表紙です。「{start}」で最初のページがひらきます。',
    read: 'あなたが文を声に出して読み、子どもは絵を見ます。',
    arrows: '左の矢印で次のページへ。えっと…右でした！ちゃんと聞いているか、たしかめたんです。',
    trip: 'おっと！矢印につまずいて、ページをめくっちゃいました。これも予定どおり！',
    swipe: '絵の上を指でスワイプしても、絵を2回タップしてもめくれます。ぼくはしっぽでめくるよ！',
    night: '月のボタンで夜モードになり、画面が暗くなります。ふぁ〜…失礼、あくびが出ました。',
    music: '音符のボタンで、静かな音楽をつけたり消したりします。',
    hide: 'この矢印でメニューをかくします。絵と文だけになります。',
    end: 'お話はいつも「{goodnight}」で終わります。そうしたら、ねんねの時間。ぼくもです。',
    facts: 'ここにお話の本当の事実があります。大人向けに、たしかめ済みです。',
    home: 'ここから、すべてのお話にもどれます。ぼくもここから来ました！',
    bye: 'またぼくに会いたかったら、ここをタップしてね。たのしい読書を！では、ふかぶかとおじぎ。',
    ui: { next: '次へ', skip: 'スキップ', done: 'おわり', replay: '読み方は？キジのボブが案内します', name: 'キジのボブ' },
  },
  zh: {
    hello: '哎呀，太近了！我往后退一点。我是野鸡鲍勃，来教你怎么读这些故事。',
    shelf: '所有故事都住在这里。我把它们分好了组，就像放在书架上。',
    pick: '点一下“{read}”，故事就打开了。哦，这个故事讲的是我！',
    cover: '这是封面。“{start}”会打开第一页。',
    read: '你把文字读出来，孩子看着画面。',
    arrows: '左边的箭头翻到下一页。呃……是右边的！我在看你有没有认真听。',
    trip: '哎呀！我被箭头绊了一下，把书页翻过去了。这都是计划好的！',
    swipe: '你也可以在画面上滑动，或者在画面上点两下。我呢，用尾巴！',
    night: '月亮按钮打开夜间模式，屏幕会变暗。啊～……不好意思，我打了个哈欠。',
    music: '音符按钮可以打开或关闭轻柔的音乐。',
    hide: '这个箭头可以收起菜单，只留下画面和文字。',
    end: '每个故事都以“{goodnight}”结束。然后就该睡觉了。我也是。',
    facts: '这里是故事里的真实知识，已经核实过，给大人看。',
    home: '从这里可以回到所有故事。我就是从这里来的！',
    bye: '想再见到我，就点这里。阅读愉快！现在，深深鞠一躬。',
    ui: { next: '下一步', skip: '跳过', done: '完成', replay: '怎么读？野鸡鲍勃来教你', name: '野鸡鲍勃' },
  },
  uk: {
    hello: 'Ой, занадто близько! Відступаю. Я, фазан Боб, покажу тобі, як читати ці казки.',
    shelf: 'Тут живуть усі казки. Я розклав їх на групи, як на полиці.',
    pick: 'Торкнися «{read}», і казка відкриється. О, ця про мене!',
    cover: 'Це обкладинка. «{start}» відкриває першу сторінку.',
    read: 'Ти читаєш текст уголос, а дитина розглядає малюнок.',
    arrows: 'Стрілка ліворуч гортає далі. Е-е… праворуч! Я перевіряв, чи ти уважно слухаєш.',
    trip: 'Ой! Я перечепився через стрілку й перегорнув сторінку. Так і було задумано!',
    swipe: 'Можна також провести пальцем по малюнку. Або двічі торкнутися його. А я волію хвостом!',
    night: 'Місяць вмикає нічний режим, екран стає темнішим. А-а-ах… вибач, я позіхнув.',
    music: 'Нотка вмикає й вимикає тиху музику.',
    hide: 'Ця стрілка ховає меню. Залишаються тільки малюнок і текст.',
    end: 'Кожна казка закінчується словом «{goodnight}». Тоді час спати. Мені теж.',
    facts: 'Тут правдиві факти з казки. Перевірені, для дорослих.',
    home: 'А звідси ти повернешся до всіх казок. Я саме так сюди прийшов!',
    bye: 'Торкнися тут, якщо захочеш побачити мене знову. Приємного читання! А тепер низький уклін.',
    ui: { next: 'Далі', skip: 'Пропустити', done: 'Готово', replay: 'Як читати? Покаже фазан Боб', name: 'фазан Боб' },
  },
  cs: {
    hello: 'Jejda, moc blízko! Už couvám. Já, bažant Bob, ti ukážu, jak číst tyhle pohádky.',
    shelf: 'Tady bydlí všechny pohádky. Rozdělil jsem je do skupin, jako na poličce.',
    pick: 'Klepni na „{read}“ a pohádka se otevře. Ó, tahle je o mně!',
    cover: 'Tohle je obálka. „{start}“ otevře první stránku.',
    read: 'Ty čteš text nahlas a dítě se dívá na obrázek.',
    arrows: 'Šipka vlevo otočí na další stránku. Ehm… vpravo! Zkoušel jsem, jestli dáváš pozor.',
    trip: 'Jejda! Zakopl jsem o šipku a otočil stránku. Přesně podle plánu!',
    swipe: 'Můžeš taky přejet prstem po obrázku. Nebo na něj dvakrát klepnout. Já radši ocasem!',
    night: 'Měsíc zapne noční režim, obrazovka ztmavne. Aaach… promiň, zívl jsem.',
    music: 'Notička zapíná a vypíná tichou hudbu.',
    hide: 'Tahle šipka schová menu. Zůstane jen obrázek a text.',
    end: 'Každá pohádka končí slovem „{goodnight}“. Pak je čas spát. Pro mě taky.',
    facts: 'Tady jsou skutečná fakta z pohádky. Ověřená, pro dospělé.',
    home: 'A tudy se vrátíš ke všem pohádkám. Tudy jsem přišel!',
    bye: 'Klepni sem, jestli mě chceš zase vidět. Hezké čtení! A teď se hluboce ukloním.',
    ui: { next: 'Dál', skip: 'Přeskočit', done: 'Hotovo', replay: 'Jak číst? Ukáže bažant Bob', name: 'bažant Bob' },
  },
  sk: {
    hello: 'Jejda, príliš blízko! Už cúvam. Ja, bažant Bob, ti ukážem, ako čítať tieto rozprávky.',
    shelf: 'Tu bývajú všetky rozprávky. Rozdelil som ich do skupín, ako na poličke.',
    pick: 'Ťukni na „{read}“ a rozprávka sa otvorí. Ó, táto je o mne!',
    cover: 'Toto je obálka. „{start}“ otvorí prvú stránku.',
    read: 'Ty čítaš text nahlas a dieťa sa pozerá na obrázok.',
    arrows: 'Šípka vľavo otočí na ďalšiu stránku. Ehm… vpravo! Skúšal som, či dávaš pozor.',
    trip: 'Jejda! Potkol som sa o šípku a otočil stránku. Presne podľa plánu!',
    swipe: 'Môžeš aj potiahnuť prstom po obrázku. Alebo naň dvakrát ťuknúť. Ja radšej chvostom!',
    night: 'Mesiac zapne nočný režim, obrazovka stmavne. Aaach… prepáč, zívol som.',
    music: 'Notička zapína a vypína tichú hudbu.',
    hide: 'Táto šípka schová menu. Zostane len obrázok a text.',
    end: 'Každá rozprávka sa končí slovom „{goodnight}“. Potom je čas spať. Aj pre mňa.',
    facts: 'Tu sú skutočné fakty z rozprávky. Overené, pre dospelých.',
    home: 'A tadiaľto sa vrátiš ku všetkým rozprávkam. Tadiaľto som prišiel!',
    bye: 'Ťukni sem, ak ma chceš znova vidieť. Pekné čítanie! A teraz sa hlboko ukloním.',
    ui: { next: 'Ďalej', skip: 'Preskočiť', done: 'Hotovo', replay: 'Ako čítať? Ukáže bažant Bob', name: 'bažant Bob' },
  },
  ro: {
    hello: 'Hopa, prea aproape! Mă dau înapoi. Eu, fazanul Bob, îți arăt cum se citesc aceste povești.',
    shelf: 'Aici locuiesc toate poveștile. Le-am pus pe grupe, ca pe un raft.',
    pick: 'Atinge „{read}” și povestea se deschide. Oh, asta e despre mine!',
    cover: 'Aceasta e coperta. „{start}” deschide prima pagină.',
    read: 'Tu citești textul cu voce tare, iar copilul se uită la imagine.',
    arrows: 'Săgeata din stânga dă pagina mai departe. Ăăă… cea din dreapta! Verificam dacă ești atent.',
    trip: 'Hopa! M-am împiedicat de săgeată și am dat pagina. Exact cum plănuisem!',
    swipe: 'Poți și să glisezi degetul pe imagine. Sau să o atingi de două ori. Eu prefer coada!',
    night: 'Luna pornește modul de noapte, ecranul se întunecă. Aaah… scuze, am căscat.',
    music: 'Nota pornește și oprește muzica liniștită.',
    hide: 'Săgeata asta ascunde meniul. Rămân doar imaginea și textul.',
    end: 'Fiecare poveste se termină cu „{goodnight}”. Apoi e vremea de culcare. Și pentru mine.',
    facts: 'Aici sunt faptele adevărate din poveste. Verificate, pentru adulți.',
    home: 'Iar pe aici te întorci la toate poveștile. Pe aici am venit și eu!',
    bye: 'Atinge aici dacă vrei să mă mai vezi. Lectură plăcută! Și acum, o plecăciune adâncă.',
    ui: { next: 'Mai departe', skip: 'Sari peste', done: 'Gata', replay: 'Cum citim? Îți arată fazanul Bob', name: 'fazanul Bob' },
  },
  hu: {
    hello: 'Hoppá, túl közel! Már hátrálok is. Én, Bob, a fácán, megmutatom, hogyan olvasd ezeket a meséket.',
    shelf: 'Itt lakik az összes mese. Csoportokba rendeztem őket, mint egy polcon.',
    pick: 'Koppints a „{read}” gombra, és kinyílik a mese. Ó, ez rólam szól!',
    cover: 'Ez a borító. A „{start}” megnyitja az első oldalt.',
    read: 'Te hangosan olvasod a szöveget, a gyerek pedig nézi a képet.',
    arrows: 'A bal nyíl lapoz tovább. Öö… a jobb! Csak megnéztem, figyelsz-e.',
    trip: 'Hoppá! Megbotlottam a nyílban, és lapoztam. Pont így terveztem!',
    swipe: 'Húzhatod is az ujjad a képen. Vagy koppints rá kétszer. Én a farkamat használom!',
    night: 'A hold bekapcsolja az éjszakai módot, a képernyő sötétebb lesz. Áááh… bocsánat, ásítottam.',
    music: 'A hangjegy be- és kikapcsolja a halk zenét.',
    hide: 'Ez a nyíl elrejti a menüt. Csak a kép és a szöveg marad.',
    end: 'Minden mese azzal ér véget: „{goodnight}”. Akkor ideje aludni. Nekem is.',
    facts: 'Itt vannak a mese igaz tényei. Ellenőrizve, felnőtteknek.',
    home: 'Erre pedig visszajutsz az összes meséhez. Én is erre jöttem!',
    bye: 'Koppints ide, ha újra látni szeretnél. Jó olvasást! És most egy mély meghajlás.',
    ui: { next: 'Tovább', skip: 'Kihagyás', done: 'Kész', replay: 'Hogyan olvassunk? Bob, a fácán megmutatja', name: 'Bob, a fácán' },
  },
};

/** One step's line in a language, with the reader's real button labels filled in. */
export function lineOf(lang: string, id: LineId, labels: { read: string; start: string; goodnight: string }): string {
  const raw = (LINES[lang] ?? LINES.en!)[id];
  return raw.replace(/\{(read|start|goodnight)\}/g, (_, k: keyof typeof labels) => labels[k]);
}

export const tourUi = (lang: string): TourUi => LINES[lang]?.ui ?? LINES.en!.ui;

/** the languages Bob speaks (recorded voice); the others: the bubble only */
export const SPOKEN = ['pl', 'en'] as const;
