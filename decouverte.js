'use strict';
/*
 * V13 · Découverte : monuments qui s'illuminent en OR à l'approche, fiches sourcées,
 * oursons virtuels à attraper dans les jardins, points du rallye photo placés par l'organisateur.
 * - Position lue uniquement via window.bearRallyeFix (GPS réel lancé par l'utilisateur, jamais en démo) :
 *   aucune nouvelle demande de position, aucun envoi, aucune position stockée.
 * - Stockage local : oursons attrapés (identifiant + date) et points de l'organisateur sur cet appareil.
 */
(function(root){
  const NEAR_M=40, LEAVE_M=70, MAX_ACCURACY_M=45, MAX_AGE_MS=15000, BEAR_M=13, POLL_MS=2000;
  // Mode secours : si l'ours bogue, il se valide après 2 min à moins de 60 m.
  const DEGRADED_MS=120000, DEGRADED_NEAR_M=60; let stuck=null;
  // Mise en avant des commerces suspendue : seuls les lieux de patrimoine sont suivis (aucun repère commerce).
  const COMMERCES_ACTIVE=true;
  const BEARS_KEY='bear-oursons-v1', RALLY_KEY='bear-rallye-points-v1';
  const BOX={minLat:46.95,maxLat:47.25,minLon:-1.5,maxLon:-1.05};
  // 14 oursons, espacés d’au moins 500 m le long du parcours (ordre du parcours). Chacun sur un point réel de data/parcours.json (index « i »).
  // Récit court pour les enfants, lu par les parents. Anecdote historique seulement si le lien est sourcé (champ « appui »).
  const B=(id,nom,km,i,latitude,longitude,indice,appui,source)=>Object.freeze({id,nom,km,i,latitude,longitude,indice,appui:appui||null,source:source||null});
  const BEARS=Object.freeze([
    B("ourson-gaudin","BAUDRI",0,0,47.086042,-1.286294,"BAUDRI de Clisson est le plus ancien membre connu de la lignée DE CLISSON. Il vivait ici il y a presque 1000 ans (1061-1080), sous le nom de BALDRI DE CLIZUN. BAUDRI veillera sur toi pendant cette découverte de la ville.",null,null),
    B("ourson-darnel","DARNEL",0.49,42,47.088565,-1.284478,"DARNEL est un personnage de Clisson du temps de la Révolution française (1789). Il représentait la Justice au nom du Seigneur. Dans cette église, un jour de mai 1789, toute la ville s’est réunie. Darnel présidait, et 119 Clissonnais ont écrit ce qu’ils voulaient changer : que chacun puisse aspirer à tous les emplois, que l’impôt soit plus simple, que la presse soit libre.","Sous la présidence du sénéchal Pierre-Marie Darnel","sources/wikipedia/Église_Saint-Jacques_de_Clisson.txt"),
    B("ourson-cuchaud","CUCHAUD",0.86,69,47.088143,-1.280969,"CUCHAUD veille sur le lieu de l’ancien bateau-lavoir. Depuis 1856, on venait laver le linge au bord de la Sèvre, en bavardant. Le bateau a disparu, mais Cuchaud est resté au bord de l’eau pour garder ces matins pleins de rires. Sais-tu que ce sont des adolescents, avec l’association ANIMAJE, qui ont reconstruit ce lavoir, pendant plusieurs étés, depuis 2021 ?",null,null),
    B("ourson-valentin","VALENTIN",1.4,132,47.087809,-1.276782,"Jacques-Charles VALENTIN était marchand-boucher du roi Louis XVI avant la Révolution française ! Il était aussi un grand ami de François-Frédéric Lemot, ce qui explique comment il est arrivé de Paris à Clisson. Entre 1810 et 1817, il a transformé l’ancien couvent de religieuses de la Trinité en belle demeure, dans le style des belles maisons italiennes. Je l’ai vu travailler, et ce domaine a gardé l’esprit de son ami sculpteur.","Le négociant Jacques-Charles Valentin, amis de Lemot, installe sa résidence dans l'ancien couvent des Bénédictines de la Trinité","sources/wikipedia/Domaine_de_la_Garenne_Lemot.txt"),
    B("ourson-alain-thomas","TOM",1.86,194,47.08693,-1.276517,"TOM veille sur Le Jardin du Héron, une fresque réalisée par le peintre nantais Alain Thomas. Il a adoré observer le peintre en pleine création, alors il l’a aussi regardé quand il a peint La Cascade aux Toucans (à l’angle de la rue de la Vallée et de la rue Saint-Antoine). TOM a laissé ici sa longue vue pour que tu puisses regarder ce beau dessin !",null,null),
    B("ourson-barthy","BARTHY",2,204,47.085833,-1.277,"BARTHY (son vrai nom c’est Barthélemy Lemot) était le fils du sculpteur François-Frédéric Lemot (que tu vas bientôt le trouver sur ton chemin). Il s’installe à Clisson en 1841, et il est plusieurs fois maire de la ville, jusqu’en 1881. C’est lui qui achève la villa de son père, et qui fait construire le belvédère, l’escalier monumental et la colonnade. Il donne le style italien à plusieurs bâtiments publics. Un maire qui aime l’art, et ça se voit dans la ville !","devient plusieurs fois maire de la ville jusqu'en 1881","sources/wikipedia/Domaine_de_la_Garenne_Lemot.txt"),
    B("ourson-vesta","VESTA",2.81,282,47.08519,-1.27148,"VESTA est une déesse des Romains depuis 2500 ans ! Elle protège le feu, la chaleur de la maison et la famille. À Rome, des gardiennes, les vestales, veillaient jour et nuit sur une flamme sacrée qui ne devait jamais s’éteindre. Le temple de Vesta du parc rappelle ce feu. Et il y a le même Temple de Vesta à Tivoli en Italie ! Sur cette rive de la Sèvre, Vesta veille sur Clisson, avec l’Ours de Bear is BacK. D’ici tu as un point de vue très joli sur « La Feuillée » (regarde sa grande cheminée !). C’est aujourd’hui là que les gens travaillent pour organiser le Hellfest. Si tu regardes bien, tu vas trouver une guitare géante. Mais il y a 50 ans, on inventait ici un dessin animé qui s’appelait « Le manège enchanté ». Est ce que tes parents connaissent ? Tournicoti, Tournicoton !",null,null),
    B("ourson-lemot","LEMOT",3.22,312,47.084889,-1.276093,"François-Frédéric Lemot était un sculpteur venu de Lyon. Son ami François Cacault l’attire à Clisson en 1805. La ville est alors complètement détruite à cause de la guerre de 1793 : tout a été brûlé ! LEMOT tombe quand même amoureux de Clisson, il achète ce parc et rêve de le transformer en coin d’Italie au bord de la Sèvre. Il veut que ça ressemble à la ville de TIVOLI, sa ville préférée. En même temps, il devient sculpteur officiel de Napoléon Ier ! Il travaille ici jusqu’à sa mort en 1827, et il est enterré dans le temple de l’Amitié que tu peux voir juste en face, regarde ! Quand tu marches ici, tu marches dans son rêve. C’est incroyable, non ?","acquiert cette propriété de la Garenne dès le 26 juin 1805","sources/wikipedia/Domaine_de_la_Garenne_Lemot.txt"),
    B("ourson-guillaume","GUILLAUME",3.01,304,47.084764,-1.273673,"GUILLAUME est un des Seigneurs de la Famille de Clisson. Il a vécu dans les années 1200. Avant lui, le château était en bois. Il l’a transformé en château de pierre, il a construit des grosses tours, et il a entouré tout ça de fossés ! (ça te rappelle l’histoire des trois petits cochons ?). Grâce à lui, la Famille de Clisson est devenue plus forte. Il connaissait bien le Roi de France. Avec sa femme Constance, ils sont les parents d’Olivier Ier de Clisson.",null,null),
    B("ourson-diane","DIANE",3.39,323,47.085654,-1.274645,"DIANE est la déesse de la chasse, de la forêt et de la Lune chez les Romains. Elle court dans les bois, et protège les animaux sauvages. Elle aussi veille sur Clisson avec l’Ours de Bear is BacK. La déesse de la chasse se trouve ici, car c’était l’ancienne réserve de chasse des Seigneurs de Clisson avant que LEMOT transforme le parc ! La même statue se trouve dans les réserves du Louvre ! En te promenant tout à l’heure au bord de la rivière, tu es passé devant des rochers dans l’eau juste après la chaussée, qui créent un courant rapide dans l’eau. Cet endroit s’appelle « les Bains de Diane » : tu peux imaginer la déesse de la chasse venant s’y baigner après avoir couru dans les bois de la Garenne.",null,null),
    B("ourson-crucy","CRUCY",3.48,331,47.086107,-1.274894,"CRUCY (Mathurin CRUCY) est un ami de François-Frédéric Lemot (ils ont tous les deux remporté le Grand Prix de Rome et séjourné en Italie), CRUCY et LEMOT font les plans des premières constructions du parc dès 1806, notamment la Maison du Jardinier ainsi que les premières études pour la Villa et le Temple de Vesta. Mais Crucy trouve qu’il y a trop de travail et il sera remplacé par un autre architecte que tu vas rencontrer un peu plus loin. Avant d’intervenir à Clisson, Mathurin Crucy était surtout connu pour avoir transformé le centre-ville de Nantes (place Graslin, théâtre Graslin, place Royale, Bourse).","Les fabriques du jardin sont construites par Mathurin Crucy et François-Frédéric Lemot","sources/wikipedia/Domaine_de_la_Garenne_Lemot.txt"),
    B("ourson-cleemputte","CLEEMPUTTE",3.68,348,47.086022,-1.272754,"CLEEMPUTTE (Pierre-Louis van Cleemputte) est un architecte parisien et un professeur de l’École Royale des Beaux-Arts ! Il reprend les travaux de la villa en 1824 quand CRUCY a trouvé ça trop compliqué. Malheureusement, LEMOT meurt avant que la villa soit terminée. Alors, elle a dû attendre l’arrivée de son fils Barthélémy (BARTHY que tu as déjà rencontré) pour recevoir son beau toit et sa grande galerie. Et la prochaine fois que tu iras à la Garenne Lemot, lève bien les yeux vers la grande maison blanche : c’est grâce aux dessins de Cleemputte qu’elle ressemble aujourd’hui à un vrai palais d’Italie !","Le bâtiment est édifié par l'architecte Pierre-Louis van Cleemputte","sources/wikipedia/Domaine_de_la_Garenne_Lemot.txt"),
    B("ourson-arsi","ARSI",4.77,394,47.08332,-1.265662,"ARSI veille sur le pont de l’Arsenal ! Autrefois, ce pont traversait une vraie frontière : d’un côté la Bretagne, de l’autre le Poitou. Mais pourquoi ce nom « Arsenal » ? En 1783, juste en face, on a transformé les vieux moulins pour recycler le fer des canons du roi ! L’usine s’appelait « La Forge » et son grand entrepôt « L’Arsenal ». Aujourd’hui, plus de canons, mais sais-tu que la gendarmerie se trouve juste en haut de cette montée ? Avec eux, ARSI monte la garde pour protéger la rivière.",null,null),
    B("ourson-loulou","LouLou",5.26,419,47.080146,-1.262344,"LOULOU t’accueille au Moulin Neuf ! Ce petit village de gîtes est très malin : il porte le nom de « neuf », mais il a plus de 300 ans ! Autrefois, on y fabriquait des tissus grâce à la force de la rivière, et les ouvriers avaient même leur propre four à pain. LOULOU, lui, est un ourson drôle, intelligent et plein d’humour (c’est le fils de LyLy et le frère de TiTi, que tu verras plus loin). Attention, il est un peu maladroit et trébuche souvent en voulant faire le malin sur les rochers de la chaussée ! S’il est sur ton chemin, il va te faire rire.",null,null),
    B("ourson-kayak","PEF",5.79,478,47.077265,-1.259898,"PEF, c’est le surnom de deux frères : Pierre Et François Cacault ! François voyageait pour représenter la France, et Pierre était artiste peintre. Obligés de quitter l’Italie à cause de la guerre, ils arrivent à Clisson en 1798 et tombent amoureux de la vallée. Ensemble, ils ouvrent un musée rempli de trésors rapportés d’Italie ! Regarde la Sèvre devant toi : aujourd’hui, PEF veille sur la rivière, comme il a veillé sur son ami LEMOT !","y ont fondé un musée","sources/wikipedia/Domaine_de_la_Garenne_Lemot.txt"),
    B("ourson-titi","TiTi",6.62,528,47.074554,-1.251701,"TITI, le petit frère de LouLou et le fils de LyLy, est un ourson très agile ! Il adore grimper dans les arbres, sauter de rocher en rocher et il n’a peur de rien : c’est un vrai courageux ! Depuis la rive de Gétigné, regarde juste en face, de l’autre côté de l’eau, à Cugand : tu vois cette grande maison en pierre au bord de la rivière ? C’est un très vieux moulin ! TITI a repéré un copain ourson qui garde cet endroit. Rejoins-le tranquillement pour découvrir le secret de ce moulin !",null,null),
    B("ourson-foulon","FOULON",7.33,573,47.074762,-1.254249,"FOULON te souhaite la bienvenue au Moulin à Foulon de Gaumier ! Avec ses 500 ans d’histoire, ce moulin est unique : c’est le seul de ce genre encore en état de fonctionner en France ! Regarde la grande roue près de l’eau : autrefois, la force de la rivière faisait bouger d’énormes marteaux en bois de 250 kilos. Ils tapaient pendant des heures sur les tissus de laine pour les rendre tout doux, épais et bien chauds ! Avec FOULON, écoute le bruit de la rivière : on entend presque encore le grand « boum-boum » des marteaux !",null,null),
    B("ourson-lyly","LyLy",8.81,677,47.080121,-1.26343,"LYLY est une maman géniale : belle, drôle, intelligente et sportive, elle encourage LouLou et TiTi dans chaque aventure ! Ce n’est pas un hasard si elle veille ici, à la grotte de la Grenotière. Lève les yeux vers ce rocher aménagé comme la célèbre grotte de Lourdes : en 1947, les habitants ont créé cet endroit pour remercier que les enfants du village aient été protégés pendant la guerre. Ici, peu importe ton histoire ou tes croyances, LYLY t’invite à savourer ce coin de paix au bord de la Sèvre.",null,null),
    B("ourson-marguerite","MARGUERITE",9.52,746,47.08373,-1.267378,"MARGUERITE porte le nom d’une grande dame du Moyen Âge, Marguerite de Clisson, surnommée « Margot la Boiteuse » ! Fille du célèbre chevalier Olivier V de Clisson, elle était connue pour son caractère bien trempé, mais l’oursonne MARGUERITE, elle, adore le calme de cette rivière. Regarde ces énormes blocs de granit dans la Sèvre : ils ont été polis par l’eau pendant des millions d’années ! En été, on peut même aller dessus pour pique-niquer entre amis. Installe-toi près de MARGUERITE, écoute l’eau couler et recharge tes batteries !","Marguerite de Clisson, fille d'Olivier V","sources/wikipedia/Château_de_Clisson.txt"),
    B("ourson-benji","BENJI",9.7,759,47.084565,-1.269365,"BENJI monte la garde juste devant la grille de La Feuillée ! Tout à l’heure, l’oursonne Vesta te l’avait montrée de loin avec sa grande cheminée. Maintenant, tu es devant les bureaux du Hellfest, le célèbre festival de musique rock et métal qui fait vibrer Clisson chaque été ! BENJI est un clin d’œil à Ben Barbaud, celui qui a créé cette incroyable aventure musicale. Regarde derrière la grille tout ce qui rappelle le rock : c’est aussi ici, il y a 50 ans, qu’on filmait le dessin animé Le Manège enchanté !",null,null),
    B("ourson-plessi","PLESSI",10.09,797,47.082814,-1.273269,"PLESSI veille sur le magnifique Moulin de Plessard ! Regarde ce grand bâtiment au bord de l’eau : avec ses briques rouges, ses fenêtres arrondies et ses tuiles rondes, on se croirait en Italie ! Détruit pendant la guerre de 1793, il a été reconstruit au XIXe siècle dans le style italien de Clisson. Bien avant, on y fabriquait du papier et de la farine grâce à la force de la rivière. Regarde aussi la grande chaussée en pierre qui barre la Sèvre : elle servait à retenir l’eau pour faire tourner les roues du moulin !",null,null),
    B("ourson-jeanne","JEANNE",10.27,807,47.082606,-1.275384,"JEANNE porte le nom de Jeanne de Belleville, une femme pirate du Moyen Âge et la maman d’Olivier V de Clisson ! Elle t’accueille à l’entrée du Parc Henri IV, un lieu magique qui doit son nom au futur roi Henri IV, venu camper ici en 1588. Mais ce parc cache un secret encore plus grand : c’est au cœur de ce parc que vivait l’ours d’Olivier V de Clisson ! C’est aussi ici que l’équipe de Bear is Back a découvert la grotte légendaire et le précieux manuscrit d’Olivier V, qui raconte toutes ses aventures avec son ours. Regarde bien autour de toi !","Sa femme, Jeanne de Belleville, se réfugie en Angleterre avec son fils","sources/wikipedia/Château_de_Clisson.txt"),
    B("ourson-jipe-body","JIPÉ BODY",10.59,830,47.084895,-1.277719,"JIPÉ BODY, c’est l’ourson qui connaît tout le monde et tous les secrets de Clisson ! Dès qu’il met une patte dehors, impossible de faire dix pas sans qu’on l’arrête toutes les deux minutes pour discuter, comme une vraie star ! Super curieux, il filme les aventures de la ville et soutient Bear is Back. Lève les yeux vers les grands arbres juste au-dessus de ta tête : tout en haut, derrière ce mur de feuilles, se cache le Temple de l’Amitié bâti par Lemot pour ses meilleurs amis ! On ne le voit pas d’ici, mais JIPÉ BODY le sait bien : c’est le coin parfait pour célébrer les vrais copains !",null,null),
    B("ourson-oli","OLI",10.87,860,47.085809,-1.280424,"OLI, c’est le surnom d’Olivier V de Clisson, un grand chevalier né ici au Moyen Âge, en 1336 ! Il était si courageux qu’il est devenu le chef de toutes les armées du roi de France. Mais son plus beau secret est ailleurs : tout jeune, il a trouvé un petit ourson perdu et l’a adopté ! Ils ont grandi ensemble comme deux vrais frères, et l’ours a toujours veillé sur Olivier et sur Clisson. Aujourd'hui Bear is BacK continue de faire vivre sa légende.","devenu connétable en 1380","sources/wikipedia/Château_de_Clisson.txt"),
    B("ourson-chevalier","ÉCHO",11,884,47.085608,-1.280095,"ÉCHO est une petite oursonne très joueuse qui adore répéter tout ce qu’elle entend ! Elle porte le nom de la nymphe Écho, un esprit magique de la nature dans la mythologie romaine dont la voix résonne dans les vallées. Perchée ici tout en haut du parc, juste en face du château, elle a trouvé le meilleur balcon de Clisson ! Regarde en bas : tu reconnais le Parc Henri IV au bord de la Sèvre, là où tu marchais juste avant ? D’ici, tout paraît minuscule ! Écoute bien les bruits qui montent jusqu’à toi : ÉCHO veille sur toute la vallée d’en haut !",null,null),
    B("ourson-menard","MENARD",11.73,990,47.087601,-1.281317,"MENARD (René Ménard) était un architecte nantais qui a reconstruit la belle église Notre-Dame en 1887 ! L’ancienne église du Moyen Âge avait été brûlée pendant la guerre de 1793. Pour redonner vie à ce bâtiment, Ménard a voulu suivre le rêve de Lemot : il s’est inspiré d’une célèbre église de Rome, en Italie ! Regarde son haut clocher carré (on l’appelle un campanile) et entre voir la grande charpente en bois au plafond ainsi que l’immense peinture au fond. Grâce à MENARD, même les églises de Clisson ont un air d’Italie !","reconstruite en 1887-1888, par l'architecte nantais René Ménard","sources/wikipedia/Église_Notre-Dame_de_Clisson.txt"),
    B("ourson-caillus","CAILLUS",11.91,1023,47.087369,-1.282432,"CAILLUS est un fin gourmet qui adore les bons petits plats ! Il porte le vrai surnom de Julien Cailler, le charcutier-traiteur qui cuisine juste à côté. Julien aide Bear is Back depuis le tout premier jour, alors CAILLUS a hérité d’une mission très importante à Clisson : veiller à ce que les habitants aient toujours tout ce qu’il faut pour bien se nourrir ! Regarde bien la vitrine devant toi : entre les spécialités et les bonnes odeurs qui s’échappent, CAILLUS a déjà l’eau à la bouche !",null,null),
    B("ourson-clisson","???",12.04,1040,47.086821,-1.283363,"L’OURS LÉGENDAIRE garde encore son prénom secret pour aujourd’hui… Mais c’est le tout premier de la bande, le célèbre Ours d’Olivier V de Clisson ! C’est l’ancêtre de tous les oursons que tu as rencontrés sur ton chemin. Sa grotte secrète se cache là-bas, dans le Parc Henri IV, mais il s’est baladé jusqu’ici exprès pour te dire BRAVO pour ta belle balade ! Il espère que tu as passé une superbe journée et que tu as découvert plein d’endroits qu’il adore à Clisson. Regarde autour de toi : il veille toujours sur la ville. À très bientôt !",null,null),
    B("ourson-antonio","ANTONIO",1.67,179,47.086711,-1.278845,"ANTONIO te parle du quartier Saint-Antoine. On représente souvent saint Antoine avec un petit cochon à clochette : c’est l’emblème des Antonins, des moines qui soignaient le « feu de saint Antoine » avec la graisse de leurs cochons !",null,null),
    B("ourson-herve","HERVÉ",1.14,101,47.087319,-1.279518,"HERVÉ est le chef cuisinier du restaurant de la Vallée. Avant ce restaurant, c’était un hôtel-restaurant qui était dans la famille de Bear is Back.",null,null),
    B("ourson-chanson","CHANSON",0.96,82,47.087805,-1.279883,"CHANSON est ici, en bas du foyer des jeunes de Clisson, ANIMAJE. Son directeur a beaucoup participé à l’adolescence de la Team Bear is Back.",null,null),
    B("ourson-tivoli","TIVOLI",1.28,113,47.089328,-1.278821,"TIVOLI veille sur le Tivoli : son histoire arrive bientôt.",null,null),
    B("ourson-cascada","CASCADA",0.39,36,47.093857,-1.28444,"CASCADA veille sur l’auberge de la Cascade : son histoire arrive bientôt.",null,null),
    B("ourson-looxor","LOOXOR",1.45,146,47.097379,-1.269865,"LOOXOR veille sur une ancienne boîte de nuit où la Team Bear is Back a passé quelques soirées dans sa jeunesse. Le bâtiment a été transformé en Hellcity : dans la salle du restaurant, tu es sur l’ancienne piste de danse !",null,null),
    B("ourson-mellarium","MELLARIUM",4.04,357,47.097801,-1.265847,"MELLARIUM veut dire « lieu où on élève les abeilles ». C’est aussi le nom d’un muscadet que Bear is Back fait avec ses amis viticulteurs du Vallon des Perrières. Son histoire arrive bientôt.",null,null),
    B("ourson-spirit","SPIRIT",1.35,126,47.088502,-1.276933,"SPIRIT veille près de l’église de la Trinité, un monument historique de Clisson. Son histoire arrive bientôt.",null,null),
    B("ourson-apollon","APOLLON",1.45,146,47.088785,-1.274969,"APOLLON est le frère de Diane. Il veille dans le pavillon de chasse !",null,null),
    B("ourson-beatrix","BEATRIX",11.48,939,47.086709,-1.281289,"BEATRIX est la fille d’Olivier V de Clisson. Son histoire arrive bientôt.",null,null),
    B("ourson-legendia","LEGENDIA",11.37,917,47.086851,-1.282294,"LEGENDIA veille à la porte de l’échoppe des légendes. Son histoire arrive bientôt.",null,null),
    B("ourson-mickael","MICKAEL",10.54,826,47.083798,-1.278325,"MICKAEL est un ami de Bear is Back, patron du VVF. Son histoire arrive bientôt.",null,null),
    B("ourson-molay","MOLAY",10.27,807,47.080485,-1.275492,"MOLAY est un chef templier. Jacques de Molay, le dernier grand maître des Templiers, portait le même nom.",null,null),
    B("ourson-morin","MORIN",11.21,906,47.083219,-1.283783,"MORIN porte le nom du président de l’association du cinéma.",null,null),
    B("ourson-pepin","PEPIN",0,0,47.086135,-1.290443,"PEPIN veille sur un passage secret, au cœur du quartier qui a vu grandir Bear is Back quand ils étaient enfants !",null,null),
  ]);
  const finite=(n,min,max)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max;
  const text=(s,max)=>typeof s==='string'&&s.trim().length>0&&s.trim().length<=max;

  function haversine(a,b){
    const R=6371008.8,rad=Math.PI/180,dLat=(b.latitude-a.latitude)*rad,dLon=(b.longitude-a.longitude)*rad;
    const h=Math.sin(dLat/2)**2+Math.cos(a.latitude*rad)*Math.cos(b.latitude*rad)*Math.sin(dLon/2)**2;
    return 2*R*Math.asin(Math.min(1,Math.sqrt(h)));
  }
  // Position exploitable : coordonnées valides, précision ≤ 30 m, récente. Sinon null (aucune estimation).
  function readFix(fix,now=Date.now()){
    if(!fix||!finite(fix.latitude,-90,90)||!finite(fix.longitude,-180,180))return null;
    if(!finite(fix.accuracy,0,MAX_ACCURACY_M)||fix.accuracy===0)return null;
    if(!finite(fix.timestamp,0,Infinity)||now-fix.timestamp>MAX_AGE_MS||fix.timestamp-now>5000)return null;
    return fix;
  }
  // Distance au contour OSM (0 à l'intérieur), sinon au repère ponctuel. Projection locale en mètres.
  function distanceToPlace(fix,place){
    const ring=place?.geometry?.type==='Polygon'?place.geometry.coordinates?.[0]:null;
    if(!Array.isArray(ring)||ring.length<4)return haversine(fix,place);
    const k=Math.cos(fix.latitude*Math.PI/180)*111320,m=111132;
    const pts=ring.map(([lon,lat])=>[(lon-fix.longitude)*k,(lat-fix.latitude)*m]);
    let inside=false,best=Infinity;
    for(let i=0,j=pts.length-1;i<pts.length;j=i++){
      const [xi,yi]=pts[i],[xj,yj]=pts[j];
      if((yi>0)!==(yj>0)&&0<(xj-xi)*(0-yi)/(yj-yi)+xi)inside=!inside;
      const dx=xj-xi,dy=yj-yi,len=dx*dx+dy*dy,t=len?Math.max(0,Math.min(1,-(xi*dx+yi*dy)/len)):0;
      best=Math.min(best,Math.hypot(xi+t*dx,yi+t*dy));
    }
    return inside?0:best;
  }
  // Hystérésis : entrée à 40 m (marge d'incertitude comprise), sortie au-delà de 70 m.
  function updateNear(previous,places,fix,now=Date.now()){
    const ok=readFix(fix,now),near=new Set();
    if(ok)for(const p of places){
      const d=distanceToPlace(ok,p);
      if(d+ok.accuracy/2<=NEAR_M||(previous.has(p.id)&&d<=LEAVE_M))near.add(p.id);
    }
    else for(const id of previous)near.add(id); // signal douteux : on ne change rien plutôt que d'inventer
    return {near,entered:[...near].filter(id=>!previous.has(id)),left:[...previous].filter(id=>!near.has(id)),reliable:!!ok};
  }
  // Ours attrapable : il faut être sur place (15 m), et l'imprécision du GPS joue en faveur du joueur (moitié de la précision ajoutée).
  // Exemple : précision 8 m → rayon effectif 19 m. Précision maximale acceptée : 45 m (readFix).
  function canCatch(bear,fix,now=Date.now()){
    const ok=readFix(fix,now);
    return !!ok&&haversine(ok,bear)<=BEAR_M+ok.accuracy/2;
  }
  function loadJSON(storage,key,fallback){try{const v=JSON.parse(storage?.getItem(key)||'null');return v??fallback;}catch{return fallback;}}
  function saveJSON(storage,key,value){try{storage?.setItem(key,JSON.stringify(value));return true;}catch{return false;}}
  // Accepte l'ancien format (date seule) et le format fiche : {t: date, lieu: nom du lieu de rencontre}.
  function loadCaught(storage){
    const v=loadJSON(storage,BEARS_KEY,{});const out={};
    for(const b of BEARS){
      const x=v?.[b.id];
      if(finite(x,0,Infinity))out[b.id]={t:x,lieu:null};
      else if(x&&typeof x==='object'&&finite(x.t,0,Infinity))out[b.id]={t:x.t,lieu:typeof x.lieu==='string'?x.lieu.slice(0,120):null};
    }
    return out;
  }
  // Point de rallye : nom et défi obligatoires, coordonnées autour de Clisson, origine déclarée.
  function validRallyPoint(p){
    return !!p&&typeof p.id==='string'&&/^rp-[a-z0-9-]{4,60}$/.test(p.id)&&text(p.nom,80)&&text(p.defi,240)&&
      finite(p.latitude,BOX.minLat,BOX.maxLat)&&finite(p.longitude,BOX.minLon,BOX.maxLon)&&
      ['carte','gps'].includes(p.origine)&&(p.origine!=='gps'||finite(p.precision,0,MAX_ACCURACY_M))&&finite(p.creeLe,0,Infinity);
  }
  function makeRallyPoint({nom,defi,latitude,longitude,origine,precision,now=Date.now(),rand=Math.random}){
    const p={id:'rp-'+now.toString(36)+'-'+Math.floor(rand()*1e8).toString(36),nom:String(nom??'').trim(),defi:String(defi??'').trim(),
      latitude:Math.round(latitude*1e6)/1e6,longitude:Math.round(longitude*1e6)/1e6,origine,creeLe:now};
    if(origine==='gps')p.precision=Math.round(precision);
    return validRallyPoint(p)?p:null;
  }
  function rallyExport(points,now=Date.now()){
    return JSON.stringify({schemaVersion:1,type:'bear-rallye-points',exporteLe:new Date(now).toISOString(),
      avertissement:'Points placés par l’organisateur sur son appareil. À vérifier sur place (sécurité, accès, droit de photographier) avant publication.',
      points:points.filter(validRallyPoint)},null,2);
  }
  const fmtDist=m=>m<1000?Math.round(m/5)*5+' m':(m/1000).toLocaleString('fr-FR',{maximumFractionDigits:1})+' km';

  function attach(ui,{map,Marker,document:doc,window:win=root,storage=null,getFix=()=>win.bearRallyeFix?.()||win.bearDemoFix?.(),fiches=win.BearFiches,shipped=[]}={}){
    const el=id=>doc.getElementById(id);
    const allPlaces=(ui?.places||[]).filter(p=>p.type==='patrimoine'||(COMMERCES_ACTIVE&&p.type==='commerce')),byId=new Map(allPlaces.map(p=>[p.id,p]));
    const bears=BEARS;
    let near=new Set(),caught=loadCaught(storage),orga=false,draft=null,toastTimer=null;
    let rally=loadJSON(storage,RALLY_KEY,[]);if(!Array.isArray(rally))rally=[];rally=rally.filter(validRallyPoint);
    const shippedPoints=(Array.isArray(shipped)?shipped:[]).filter(validRallyPoint);
    const glowMarkers=new Map(),bearMarkers=new Map(),rallyMarkers=new Map();
    const toast=msg=>{const t=el('decouverte-toast');if(!t)return;t.textContent=msg;t.hidden=false;win.clearTimeout?.(toastTimer);toastTimer=win.setTimeout?.(()=>{t.hidden=true;},6000);};
    // Commerce : ouvre son site web (si connu) dans un nouvel onglet ; sinon un message discret.
    function openShop(id){
      const p=byId.get(id);if(!p)return false;
      if(typeof p.website==='string'&&/^https:\/\//.test(p.website)){try{win.open?.(p.website,'_blank','noopener');return true;}catch{/* Ouverture bloquée : rien à faire de plus. */}}
      toast(p.name+' · pas encore de site connu pour ce commerce.');return false;
    }
    // offset : décalage purement visuel en pixels (les coordonnées OSM restent inchangées).
    const marker=(element,lngLat,offset)=>{try{return new Marker(offset?{element,offset}:{element}).setLngLat(lngLat).addTo(map);}catch{return null;}};

    // ---- Fiche monument ----
    function openFiche(id){
      const p=byId.get(id),sheet=el('monument-sheet');if(!p||!sheet)return false;
      // Fiche ouverte = monument lu (mémorisé sur cet appareil, pour la partie Histoire du carnet).
      try{const lus=loadLus();lus.add(id);saveJSON(storage,LUS_KEY,[...lus]);renderHistoire();}catch{}
      if(sheet.dataset)sheet.dataset.monumentId=id;
      const f=fiches?.fiches?.[id]||null;
      el('monument-title').textContent=p.name;
      el('monument-near').textContent=near.has(id)?'✨ Tu es tout près de ce monument.':'Un monument de Clisson à découvrir.';
      el('monument-resume').textContent=f?f.resume:'L’Ours cherche encore les histoires de ce lieu. Reviens bientôt !';
      el('monument-fait').hidden=!f?.fait;
      el('monument-fait-date').textContent=f?.fait?.date||'';el('monument-fait-texte').textContent=f?.fait?.texte||'';
      el('monument-fait-absent').hidden=!f||!!f.fait;
      const more=el('monument-more');
      if(f){more.href=f.source.url;more.textContent='En savoir plus ↗';more.setAttribute('aria-label','En savoir plus : page Wikipédia « '+f.source.titre+' » (nouvel onglet)');}
      else{more.href=p.osm.url;more.textContent='Voir le lieu ↗';more.setAttribute('aria-label','Voir '+p.name+' sur OpenStreetMap (nouvel onglet)');}
      el('monument-source').textContent=f?'Source : Wikipédia, CC BY-SA 4.0.'+(f.faitSource?' Fait marquant : '+f.faitSource.titre+'.':''):'';
      if(!sheet.open)try{sheet.showModal();}catch{sheet.setAttribute('open','');}
      return true;
    }
    el('monument-close')&&(el('monument-close').onclick=()=>el('monument-sheet').close());

    // ---- Allumage OR à l'approche ----
    function glowFeatures(){
      const of=type=>({type:'FeatureCollection',features:[...near].map(id=>byId.get(id)).filter(p=>p?.type===type&&p.geometry?.type==='Polygon')
        .map(p=>({type:'Feature',properties:{id:p.id},geometry:p.geometry}))});
      return {patrimoine:of('patrimoine'),commerce:of('commerce')};
    }
    // Un repère monument qui tombe sur un ourson est repoussé à côté : le bouton du monument reste visible et touchable, et l'ourson garde son point.
    function placeGlowPins(){
      if(typeof map.project!=='function')return;
      try{
        const BEAR_R=29; // ourson prêt : 58 px, moitié = 29
        const bearPx=bears.filter(b=>!caught[b.id]).map(b=>map.project([b.longitude,b.latitude]));
        for(const [id,m] of glowMarkers){
          const p=byId.get(id);if(!p||typeof m?.setOffset!=='function')continue;
          const base=map.project([p.longitude,p.latitude]);
          const pinR=p.type==='patrimoine'?26:13; // repère doré 52 px, toscane 26 px
          let x=base.x,y=base.y;
          for(const q of bearPx){
            let vx=x-q.x,vy=y-q.y,d=Math.hypot(vx,vy);
            const need=pinR+BEAR_R+4;
            if(d>=need)continue;
            if(d<1){vx=0;vy=-1;d=1;}
            x=q.x+vx/d*need;y=q.y+vy/d*need;
          }
          m.setOffset([x-base.x,y-base.y]);
        }
      }catch{ /* projection pas prête : les repères restent à leur place */ }
    }
    function drawGlow(){
      try{
        const f=glowFeatures();
        for(const [type,color,line] of [['patrimoine','#D4AF37','#7A5911'],['commerce','#C96E4B','#7A3420']]){
          const id='bear-near-'+type;
          if(!map.getSource?.(id)){
            map.addSource(id,{type:'geojson',data:f[type]});
            map.addLayer({id:id+'-fill',source:id,type:'fill',paint:{'fill-color':color,'fill-opacity':0.75}});
            map.addLayer({id:id+'-line',source:id,type:'line',paint:{'line-color':line,'line-width':4}});
          }
          map.getSource(id)?.setData?.(f[type]);
        }
      }catch{ /* style en cours de chargement : le repère lumineux reste visible */ }
      for(const [id,m] of glowMarkers)if(!near.has(id)){m?.remove();glowMarkers.delete(id);}
      for(const id of near){
        if(glowMarkers.has(id))continue;
        const p=byId.get(id),b=doc.createElement('button'),patri=p.type==='patrimoine';
        b.type='button';b.className='place-map-pin pin-glow '+(patri?'pin-gold':'pin-toscane');b.textContent='◆';
        b.setAttribute('aria-label',p.name+(patri?' — tu es tout près, touche pour lire son histoire':' — tu es tout près de ce commerce'));
        b.onclick=()=>patri?openFiche(id):openShop(id);
        glowMarkers.set(id,marker(b,[p.longitude,p.latitude]));
      }
      placeGlowPins();
    }

    // ---- Oursons ----
    // Lieu de rencontre : le repère le plus proche (≤ 120 m), sinon la position sur la boucle.
    function meetingPlace(bear){
      let best=null;
      for(const p of allPlaces){const d=haversine(bear,p);if(!best||d<best.d)best={p,d};}
      if(best&&best.d<=120)return best.p.name;
      return 'un endroit secret';
    }
    // Bouton « attraper » au-dessus de la carte : dès qu'un ours est à portée, pas besoin de toucher le petit marqueur (parfois caché par le panneau du bas).
    let readyBtn=null;
    function showReady(bear){
      try{
        if(!readyBtn&&doc.createElement&&doc.body?.append){
          readyBtn=doc.createElement('button');readyBtn.type='button';readyBtn.className='bear-ready';readyBtn.hidden=true;
          doc.body.append(readyBtn);
        }
        if(!readyBtn)return;
        // Pas pendant l'accueil : le bouton n'apparaît que sur la carte.
        const accueil=doc.getElementById('welcome');
        if(!bear||(accueil&&!accueil.hidden)){readyBtn.hidden=true;return;}
        readyBtn.textContent='🧸 '+bear.nom+' est là ! Touche pour l’attraper';
        readyBtn.setAttribute('aria-label',bear.nom+' est là ! Touche pour l’attraper');
        readyBtn.onclick=()=>tryCatch(bear);
        readyBtn.hidden=false;
      }catch{/* Bouton facultatif : le marqueur sur la carte reste cliquable. */}
    }
    function nearDistance(bear,fix){const ok=readFix(fix);return ok?haversine(ok,bear):Infinity;}
    function updateStuck(bear,fix){
      const d=nearDistance(bear,fix);
      if(d<=DEGRADED_NEAR_M&&!canCatch(bear,fix)){if(!stuck||stuck.id!==bear.id)stuck={id:bear.id,since:Date.now()};}
      else if(stuck&&stuck.id===bear.id&&d>DEGRADED_NEAR_M)stuck=null;
    }
    function degradedOk(bear,fix){return !!stuck&&stuck.id===bear.id&&Date.now()-stuck.since>=DEGRADED_MS&&nearDistance(bear,fix)<=DEGRADED_NEAR_M;}
    let lastRoarId=null;
    function renderBears(fix){
      let toCatch=null;
      // Tous les oursons non attrapés sont visibles, dans l'ordre que tu veux (règle « un ours à la fois » annulée le 17/11/2026).
      // L'état « traces d'ourson » ne suit que le plus proche non attrapé.
      const pending=bears.filter(b=>!caught[b.id]);
      const nextBear=pending.length?(fix?pending.reduce((best,b)=>nearDistance(b,fix)<nearDistance(best,fix)?b:best):pending[0]):null;
      if(nextBear)updateStuck(nextBear,fix);
      for(const bear of bears){
        // Un ours attrapé quitte la carte : il est désormais dans le carnet.
        if(caught[bear.id]){bearMarkers.get(bear.id)?.remove?.();bearMarkers.delete(bear.id);continue;}
        let m=bearMarkers.get(bear.id),b=m?.getElement?.()||m?._el;
        if(!m){
          b=doc.createElement('button');b.type='button';
          // Visage animé à l'intérieur : l'animation ne doit jamais toucher le transform de positionnement MapLibre.
          const face=doc.createElement('span');face.className='ourson-face';face.setAttribute('aria-hidden','true');b.append(face);b._face=face;
          b.onclick=()=>tryCatch(bear);
          m=marker(b,[bear.longitude,bear.latitude]);if(m)m._el=b;bearMarkers.set(bear.id,m);
        }
        if(!b)continue;
        const got=!!caught[bear.id],ready=!got&&(canCatch(bear,fix)||degradedOk(bear,fix));
        if(ready&&!toCatch)toCatch=bear;
        // Conserver les classes posées par MapLibre (positionnement du marqueur) : ne remplacer que l'état de l'ourson.
        b.className=[...String(b.className||'').split(/\s+/).filter(c=>c&&!/^ourson-/.test(c)),'ourson-pin',got?'ourson-attrape':ready?'ourson-pret':'ourson-cache'].join(' ');
        (b._face||b).textContent=got?'✓':ready?'🧸':'🐾';
        b.setAttribute('aria-label',got?bear.nom+' est déjà dans ton carnet':ready?bear.nom+' est là ! Touche pour l’attraper':'Traces d’ourson : approche-toi');
      }
      // Son d'approche : un rugissement quand un ours devient attrapable (une fois par ours).
      if(toCatch&&toCatch.id!==lastRoarId){lastRoarId=toCatch.id;try{win.BearSons?.rugissement();}catch{}}
      if(!toCatch)lastRoarId=null;
      showReady(toCatch);
      renderCollection();
      placeGlowPins();
    }
    // Entrée dans le carnet : appelée une fois la rencontre terminée (ou directement sans module 3D).
    function commitCatch(bear,photo,ctx={}){
      try{win.BearSons?.attrape();}catch{}
      const win2=win;
      let from=ctx.from||bearMarkers.get(bear.id)?._el?.getBoundingClientRect?.();
      // Ours hors écran (carte décentrée) : l'envol part du centre de l'écran.
      if(from&&win.innerWidth&&(from.right<0||from.bottom<0||from.left>win.innerWidth||from.top>win.innerHeight||!from.width))from=null;
      if(!from&&win.innerWidth)from={left:win.innerWidth/2-30,top:win.innerHeight/2-30,width:60,height:60};
      const lieu=meetingPlace(bear);
      caught={...caught,[bear.id]:{t:Date.now(),lieu}};
      const saved=saveJSON(storage,BEARS_KEY,caught);
      const rank=Object.keys(caught).length;
      toast('🧸 '+bear.nom+' rejoint ton carnet ! Votre rencontre : '+lieu+'.'+(saved?'':' Ce souvenir disparaîtra à la fermeture de l’appli.'));
      renderCollection();
      bearMarkers.get(bear.id)?._el?.classList?.add('ourson-capture');
      win2.setTimeout?.(()=>renderBears(getFix()),900);
      // L'ours s'envole vers la page OURS du carnet (les autres pages sont masquées).
      win.BearCarnetPages?.show?.('ours');
      ouvrirCarnet();
      ctx.closeRencontre?.();
      pourDansCarnet(from,bear,photo);
      try{win2.navigator?.vibrate?.(80);}catch{}
      return true;
    }
    // L'ours s'envole vers le haut du carnet, puis une onde se propage et la liste défile jusqu'à sa fiche.
    let bearIndexForSettle=0;
    // Attend que la position de la fiche ne bouge plus (fin du défilement), puis appelle fn.
    function settle(fn){
      let last=null,stable=0,tries=0;
      const tick=()=>{
        const r=el('oursons-list')?.children?.[bearIndexForSettle]?.getBoundingClientRect?.();
        const y=r?Math.round(r.top):null;
        stable=y!==null&&y===last?stable+1:0;last=y;tries++;
        if(stable>=3||tries>60){fn();return;}
        setTimeout(tick,50);
      };
      setTimeout(tick,50);
    }
    function pourDansCarnet(from,bear,photo){
      try{
        const idx=bears.indexOf(bear);
        bearIndexForSettle=idx;
        const slot=el('oursons-list')?.children?.[idx];
        const host=el('rallye')||doc.body;
        const count=el('oursons-count');
        if(!from||!count||!host?.append||!doc.createElement)return;
        host.scrollTop=0;
        const to=count.getBoundingClientRect?.();
        if(!to||!to.width)return;
        const ghost=doc.createElement('div');ghost.className='carnet-ghost';ghost.setAttribute('aria-hidden','true');
        if(photo){const img=doc.createElement('img');img.src=photo;img.alt='';ghost.append(img);}else ghost.textContent='🧸';
        const w=from.width||60;
        ghost.style.left=(from.left+from.width/2-w/2)+'px';ghost.style.top=(from.top+from.height/2-w/2)+'px';ghost.style.width=w+'px';ghost.style.height=w+'px';
        host.append(ghost);
        const dx=(to.left+to.width/2)-(from.left+from.width/2),dy=(to.top+to.height/2)-(from.top+from.height/2);
        const frames=[
          {transform:'translate(0,0) scale(1)',opacity:1},
          {transform:`translate(${dx*.5}px,${dy*.5-40}px) scale(1.2)`,opacity:1,offset:.5},
          {transform:`translate(${dx}px,${dy}px) scale(.4)`,opacity:.9}];
        const step=(fn)=>{let done=false;return ()=>{if(!done){done=true;fn();}};};
        // 1) L'ours entre dans le carnet.
        const afterFlight=step(()=>{
          ghost.remove();
          // La liste est reconstruite juste après l'entrée de l'ours : on cherche la fiche au moment voulu.
          const current=()=>el('oursons-list')?.children?.[idx];
          // 2) Le carnet défile tout seul jusqu'à la fiche de l'ours.
          const slot0=current();
          const hostBox=host.getBoundingClientRect?.(),sb=slot0?.getBoundingClientRect?.();
          if(hostBox&&sb&&host.scrollBy)host.scrollBy({top:sb.top-hostBox.top-host.clientHeight/2+sb.height/2,behavior:'smooth'});
          // 3) Quand le défilement est terminé, l'onde part exactement de la photo de la fiche.
          settle(()=>{
            const slot=current();
            const target=slot?.querySelector?.('.pokedex-photo')?.getBoundingClientRect?.();
            slot?.classList?.add('pokedex-new');
            if(target&&target.width&&doc.createElement){
              const ring=doc.createElement('div');ring.className='carnet-ripple';ring.setAttribute('aria-hidden','true');
              const d=Math.max(target.width,target.height);
              ring.style.left=(target.left+target.width/2-d/2)+'px';ring.style.top=(target.top+target.height/2-d/2)+'px';
              ring.style.width=ring.style.height=d+'px';
              host.append(ring);
              const r=ring.animate?.([{transform:'scale(.6)',opacity:.9},{transform:'scale(4.5)',opacity:0}],{duration:900,easing:'ease-out',fill:'forwards'});
              if(r)r.onfinish=()=>ring.remove();else setTimeout(()=>ring.remove(),900);
            }
            setTimeout(()=>current()?.classList?.remove('pokedex-new'),2200);
          });
        });
        const anim=ghost.animate?.(frames,{duration:1000,easing:'cubic-bezier(.45,0,.3,1)',fill:'forwards'});
        if(anim)anim.onfinish=afterFlight;else setTimeout(afterFlight,1000);
        setTimeout(afterFlight,1600);
      }catch{/* Animation facultative : la fiche reste ajoutée au carnet. */}
    }
    // Carnet ouvert directement (sans passer par la carte).
    function ouvrirCarnet(){
      try{el('rallye-open')?.click();}catch{}
    }
    function tryCatch(bear){
      if(caught[bear.id]){toast(bear.nom+' est déjà dans ton carnet !');return false;}
      const fix=getFix();
      if(!canCatch(bear,fix)&&!degradedOk(bear,fix)){
        const ok=readFix(fix);
        const km='Il se cache quelque part sur le chemin.';
        toast(ok?bear.nom+' n’est pas loin. Avance encore un peu ! '+km:
          'Lance ta balade (Démarrer le GPS) pour partir à la recherche de '+bear.nom+'. '+km);
        return false;
      }
      // Avec le module 3D : rencontre (miel à l'arrêt). Sans lui : entrée directe, comme avant.
      if(win.BearRencontre?.controller){
        win.BearRencontre.controller.open(bear,{index:bears.indexOf(bear),onCaught:(photo,ctx)=>commitCatch(bear,photo,ctx)});
        return true;
      }
      return commitCatch(bear,null);
    }
    // Carnet façon pokédex : une fiche par ours, numérotée. Non rencontré = silhouette et « ??? ».
    function renderCollection(){
      const list=el('oursons-list');if(!list)return;
      list.replaceChildren();
      bears.forEach((bear,k)=>{
        const li=doc.createElement('li'),entry=caught[bear.id],km=String(bear.km).replace('.',',');
        li.className='pokedex-entry '+(entry?'is-caught':'is-hidden');
        const add=(tag,text,cls)=>{const n=doc.createElement(tag);n.textContent=text;if(cls)n.className=cls;li.append(n);return n;};
        add('p','N° '+String(k+1).padStart(2,'0'),'pokedex-num');
        const box=doc.createElement('div');box.className='pokedex-photo';box.setAttribute('aria-hidden','true');
        const photo=entry&&win.BearRencontre?.controller?.photo?.(bear.id);
        if(photo){const img=doc.createElement('img');img.src=photo;img.alt='Photo de '+bear.nom+' (rendu 3D)';img.width=84;img.height=84;img.style.cssText='width:100%;height:100%;object-fit:contain';box.append(img);}
        else if(entry){const head=doc.createElement('span');head.className='ourson-tete';head.append(doc.createElement('span'));box.append(head);
          }
        else box.textContent='?';
        li.append(box);
        add('h4',entry?bear.nom:'???');
        add('p',entry?'Rencontré le '+new Date(entry.t).toLocaleDateString('fr-FR')+' à '+(entry.lieu||'un endroit secret')+'.':'Il se cache quelque part sur le chemin.');
        add('p',entry?bear.indice:'Continue la balade pour le découvrir.','pokedex-story');
        list.append(li);
      });
      const trouves=Object.keys(caught).length;el('oursons-count').textContent=trouves+(trouves===1?' ourson rencontré':' oursons rencontrés');
      renderHistoire();
    }

    // Partie HISTOIRE & PATRIMOINE du carnet : un monument par ligne, « lu » une fois sa fiche ouverte (sur cet appareil).
    const LUS_KEY='bear-monuments-lus-v1';
    function loadLus(){const v=loadJSON(storage,LUS_KEY,[]);return new Set(Array.isArray(v)?v.filter(x=>typeof x==='string'):[]);}
    function renderHistoire(){
      const list=el('histoire-list');if(!list||!doc.createElement)return;
      const lus=loadLus(),pats=allPlaces.filter(p=>p.type==='patrimoine');
      list.replaceChildren();
      for(const p of pats){
        const li=doc.createElement('li');li.className='ourson-slot';
        const b=doc.createElement('button');b.type='button';
        const done=lus.has(p.id);
        b.textContent=(done?'✓ ':'◆ ')+p.name+' · '+(done?'lu':'à lire');
        b.setAttribute('aria-label',p.name+' : '+(done?'déjà lu, ouvrir la fiche':'ouvrir la fiche'));
        b.onclick=()=>openFiche(p.id);
        li.append(b);list.append(li);
      }
      const c=el('histoire-count');if(c)c.textContent=lus.size+' / '+pats.length+' monuments lus';
    }

    // ---- Rallye photo : points ----
    function allRally(){return [...shippedPoints,...rally];}
    function renderRally(){
      for(const [id,m] of rallyMarkers)if(!allRally().some(p=>p.id===id)){m?.remove();rallyMarkers.delete(id);}
      for(const p of allRally()){
        if(rallyMarkers.has(p.id))continue;
        const b=doc.createElement('button');b.type='button';b.className='rallye-pin';b.textContent='📷';
        b.setAttribute('aria-label','Point du rallye photo : '+p.nom);
        b.onclick=()=>toast('📷 Défi photo : '+p.defi);
        rallyMarkers.set(p.id,marker(b,[p.longitude,p.latitude]));
      }
      const list=el('orga-list');if(!list)return;
      list.replaceChildren();
      for(const p of rally){
        const li=doc.createElement('li'),t=doc.createElement('p'),del=doc.createElement('button');
        t.textContent=p.nom+' — '+p.defi+' ('+(p.origine==='gps'?'GPS ±'+p.precision+' m':'placé sur la carte')+')';
        del.type='button';del.textContent='Retirer';del.setAttribute('aria-label','Retirer le point '+p.nom);
        del.onclick=()=>{if(!win.confirm?.('Retirer le point « '+p.nom+' » de cet appareil ?'))return;rally=rally.filter(x=>x.id!==p.id);saveJSON(storage,RALLY_KEY,rally);renderRally();orgaStatus('Point retiré.');};
        li.append(t,del);list.append(li);
      }
      el('orga-count').textContent=rally.length+' point(s) placé(s) sur cet appareil'+(shippedPoints.length?' · '+shippedPoints.length+' livré(s) avec l’application':'');
      el('orga-export').disabled=!rally.length;
    }
    const orgaStatus=t=>{const s=el('orga-status');if(s)s.textContent=t;};
    function setOrga(on){
      orga=on;const b=el('orga-toggle');
      if(b){b.setAttribute('aria-pressed',String(on));b.textContent=on?'Mode organisateur : activé':'Mode organisateur : désactivé';}
      doc.body?.classList?.toggle('orga-mode',on);
      orgaStatus(on?'Ferme le carnet puis touche la carte à l’endroit du point, ou utilise « Ici (GPS) » sur place.':'Mode organisateur désactivé : la carte réagit normalement.');
    }
    function startDraft(lat,lon,origine,precision){
      draft={latitude:lat,longitude:lon,origine,precision};
      el('orga-form').hidden=false;
      el('orga-where').textContent=(origine==='gps'?'Position GPS (±'+Math.round(precision)+' m) : ':'Point touché sur la carte : ')+lat.toFixed(5)+', '+lon.toFixed(5);
      const dlg=el('rallye');if(dlg&&!dlg.open)try{dlg.showModal();}catch{}
      el('orga-nom')?.focus?.();
    }
    if(el('orga-toggle')){
      el('orga-toggle').onclick=()=>setOrga(!orga);
      el('orga-here').onclick=()=>{
        const ok=readFix(getFix());
        if(!ok){orgaStatus('Position GPS indisponible ou imprécise (> '+MAX_ACCURACY_M+' m) : lance « Démarrer le GPS » ou place le point sur la carte.');return;}
        startDraft(ok.latitude,ok.longitude,'gps',ok.accuracy);
      };
      el('orga-cancel').onclick=()=>{draft=null;el('orga-form').hidden=true;orgaStatus('Point abandonné.');};
      el('orga-save').onclick=()=>{
        if(!draft){orgaStatus('Touche d’abord la carte ou utilise « Ici (GPS) ».');return;}
        const p=makeRallyPoint({...draft,nom:el('orga-nom').value,defi:el('orga-defi').value});
        if(!p){orgaStatus('Indique un nom (80 caractères max) et un défi photo (240 max).');return;}
        rally=[...rally,p];
        if(!saveJSON(storage,RALLY_KEY,rally))orgaStatus('Stockage indisponible : le point disparaîtra au rechargement. Exporte-le maintenant.');
        else orgaStatus('Point « '+p.nom+' » ajouté sur cet appareil.');
        draft=null;el('orga-nom').value='';el('orga-defi').value='';el('orga-form').hidden=true;renderRally();
      };
      el('orga-export').onclick=()=>{
        if(!rally.length)return;
        const url=win.URL.createObjectURL(new win.Blob([rallyExport(rally)],{type:'application/json'})),a=doc.createElement('a');
        a.href=url;a.download='rallye-points-'+new Date().toISOString().slice(0,10)+'.json';doc.body.append(a);a.click();a.remove();
        win.setTimeout?.(()=>win.URL.revokeObjectURL(url),60000);
        orgaStatus('Fichier préparé. Envoie-le pour intégrer ces points à l’application de tout le monde.');
      };
    }
    map.on?.('click',e=>{if(orga&&e?.lngLat)startDraft(e.lngLat.lat,e.lngLat.lng,'carte');});

    // ---- Boucle : lecture passive de la position déjà suivie par le guidage ----
    // Bouton « histoire » au-dessus de la carte : dès qu'un monument est à portée, sa fiche s'ouvre d'un toucher, sans viser le repère doré.
    let placeBtn=null;
    function showPlaceReady(){
      try{
        // Bandeau du haut : réservé au patrimoine. Les commerces s’annoncent seulement en bas de l’écran.
        const id=[...near].find(x=>byId.get(x)?.type==='patrimoine');
        const accueil=doc.getElementById('welcome');
        if(!id||(accueil&&!accueil.hidden)){if(placeBtn)placeBtn.hidden=true;return;}
        if(!placeBtn&&doc.createElement&&doc.body?.append){
          placeBtn=doc.createElement('button');placeBtn.type='button';placeBtn.className='place-ready';placeBtn.hidden=true;
          doc.body.append(placeBtn);
        }
        if(!placeBtn)return;
        const p=byId.get(id);
        const patri=p.type==='patrimoine';
        placeBtn.textContent=patri?'◆ '+p.name+' · touche pour lire son histoire':'◆ '+p.name+' · touche pour voir ce commerce';
        placeBtn.setAttribute('aria-label',p.name+(patri?' : touche pour lire son histoire':' : touche pour voir ce commerce'));
        placeBtn.onclick=()=>patri?openFiche(id):openShop(id);
        placeBtn.hidden=false;
      }catch{/* Bouton facultatif : le repère doré reste disponible. */}
    }
    function tick(fix=getFix(),now=Date.now()){
      const r=updateNear(near,allPlaces,fix,now);
      near=r.near;
      if(r.entered.length){try{win.BearSons?.bonne();}catch{}const p=byId.get(r.entered[0]);toast('✨ '+p.name+' s’illumine ! '+(p.type==='patrimoine'?'Touche le repère doré pour découvrir son histoire.':'Touche le repère toscane pour voir ce commerce.'));try{win.navigator?.vibrate?.([40,60,40]);}catch{}}
      drawGlow();showPlaceReady();renderBears(fix);
      return r;
    }
    map.on?.('style.load',drawGlow);
    map.on?.('move',placeGlowPins);
    renderRally();renderBears(null);
    const timer=win.setInterval?.(()=>{if(!doc.hidden)tick();},POLL_MS);
    return {tick,openFiche,tryCatch,setOrga,startDraft,near:()=>new Set(near),caught:()=>({...caught}),rally:()=>allRally(),stop(){win.clearInterval?.(timer);}};
  }
  async function start(ui,{map,Marker}){
    const doc=root.document;let storage=null;try{storage=root.localStorage;}catch{}
    const shipped=Array.isArray(root.BearRallyePoints?.points)?root.BearRallyePoints.points:[];
    const controller=attach(ui,{map,Marker,document:doc,window:root,storage,shipped});
    api.controller=controller;return controller;
  }
  const api={NEAR_M,LEAVE_M,MAX_ACCURACY_M,MAX_AGE_MS,BEAR_M,BEARS,BEARS_KEY,RALLY_KEY,haversine,readFix,distanceToPlace,updateNear,canCatch,loadCaught,validRallyPoint,makeRallyPoint,rallyExport,attach,start,
    openFiche:id=>api.controller?.openFiche(id)};
  if(typeof module!=='undefined')module.exports=api;else root.BearDecouverte=api;
})(typeof window==='undefined'?globalThis:window);
