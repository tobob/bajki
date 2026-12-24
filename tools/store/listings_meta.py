"""Store name, subtitle and keywords per Apple locale (written and reviewed by hand, 2026-12-24).
Limits checked by build.py: name/subtitle <= 30 characters, keywords <= 100 bytes, no word of the name/subtitle."""

META = {
    "es-ES": ("Pastelki: cuentos para dormir", "Álbumes ilustrados animados", "niños,libros,leer,voz alta,abejas,naturaleza,preescolar,noche,sueño,bebé,familia,infantil"),
    "es-MX": ("Pastelki: cuentos para dormir", "Libros con dibujos animados", "niños,leer,voz alta,abejas,naturaleza,preescolar,noche,sueño,bebé,infantil,familia,kinder"),
    "de-DE": ("Pastelki Gutenachtgeschichten", "Bewegte Bilderbücher, Vorlesen", "Kinder,Kleinkind,Kita,Einschlafen,Bienen,Natur,Märchen,Buch,Abend,Schlaf,Baby,Eltern"),
    "fr-FR": ("Pastelki : histoires du soir", "Livres animés pour enfants", "lecture,voix haute,conte,album,abeilles,nature,dodo,sommeil,bébé,maternelle,tout-petit"),
    "fr-CA": ("Pastelki : histoires du soir", "Livres animés pour enfants", "lecture,contes,dodo,abeilles,nature,sommeil,bébé,garderie,maternelle,tout-petit,parents"),
    "it": ("Pastelki: favole della notte", "Libri illustrati in movimento", "bambini,fiabe,storie,leggere,voce alta,api,natura,nanna,sonno,asilo,bebè,genitori"),
    "pt-BR": ("Pastelki: histórias de dormir", "Livros ilustrados com animação", "crianças,contos,ler,voz alta,abelhas,natureza,sono,noite,bebê,infantil,escola,pais"),
    "pt-PT": ("Pastelki: histórias de embalar", "Livros ilustrados animados", "crianças,contos,ler,voz alta,abelhas,natureza,sono,noite,bebé,infantil,deitar,pais"),
    "nl-NL": ("Pastelki: bedtijdverhaaltjes", "Bewegende prentenboeken", "voorlezen,kinderen,peuter,kleuter,boek,bijen,natuur,slapen,avond,baby,ouders,sprookje"),
    "cs": ("Pastelki: pohádky před spaním", "Pohyblivé knížky pro děti", "čtení,nahlas,včely,příroda,spánek,usínání,batole,předškoláci,kniha,večer,rodiče"),
    "sk": ("Pastelki: rozprávky na noc", "Pohyblivé knižky pre deti", "čítanie,nahlas,včely,príroda,spánok,zaspávanie,batoľa,škôlkari,kniha,večer,rodičia"),
    "hu": ("Pastelki: esti mesék", "Mozgó képeskönyvek gyerekeknek", "felolvasás,mese,méhek,természet,alvás,elalvás,kisgyerek,ovis,könyv,baba,szülők"),
    "ro": ("Pastelki: povești de seară", "Cărți ilustrate în mișcare", "copii,citit,voce tare,albine,natură,somn,noapte,bebe,grădiniță,părinți,basme"),
    "sv": ("Pastelki: godnattsagor", "Rörliga bilderböcker för barn", "högläsning,saga,småbarn,förskola,bin,natur,sova,kväll,bebis,bok,föräldrar,läggdags"),
    "tr": ("Pastelki: uyku masalları", "Hareketli resimli kitaplar", "çocuk,hikaye,sesli okuma,arılar,doğa,gece,bebek,anaokulu,ebeveyn,masal,uyku vakti"),
    "uk": ("Pastelki: казки на ніч", "Рухомі книжки для дітей", "читання,вголос,бджоли,природа,сон,малюк,садочок"),
    "ja": ("Pastelki おやすみ絵本", "うごく絵本を読み聞かせ", "寝かしつけ,子供,幼児,童話,みつばち,自然,睡眠,物語,赤ちゃん"),
    "zh-Hans": ("Pastelki 睡前故事", "会动的图画书，亲子共读", "儿童,幼儿,绘本,朗读,哄睡,蜜蜂,自然,童话,宝宝,晚安,家长"),
}
