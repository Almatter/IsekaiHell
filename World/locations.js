// Coordinates are proposals in the original 918 × 848 map grid.
const anchors={Valyra:[544,391],
"Macer’s Tavern":[581,386],"Grand Art Gallery":[584,384],"Norroburry Village":[650,386],"The City of Azuran":[553,397],"The Celestine Academy for Seekers of Lore and Legends":[555,395],"Noghe Village":[641,377],"Wendy's Trading Post":[566,374],"Town of Faeremeadow":[604,465],Arborhaven:[581,438],"Kananto Village":[561,346],"Looming Circles":[599,425],Osun:[601,410],"The Underbelly":[583,386],"Kronum Village":[618,390],"Lupinvale Town":[604,410],"Kruhrin Village":[653,395],"Wapelin Woods":[583,405],
"Zhaojun City":[775,381],"Guifei City":[785,408],
"Nan Gau Region":[614,155],"Fort Nan Gau":[610,145],"Nan Pass":[677,212],"Nara no Nox Shogunate":[500,217],"Masanori Domain":[482,231],"Five Thousand Peony Blossoms, Masanori Geisha House":[485,232],"Shrine of Fallen Blossoms":[470,235],"Nohara-shi City":[518,225],"Shi Shogunate of the Ginji Domain":[435,307],"Sanmari Tea House":[438,309],"Holy City of Vegard":[451,269],"Yale Village":[541,193],"Gearshift Gorge":[552,247],"Taeko Village":[502,349],"Umi Village":[390,188],"Tower of Paizu Mountains":[654,259],"Frozen Giant's Hand":[635,248],"Shrine of the Cleansed Curses":[516,272],"Great Northern Dungeon":[679,132],"Gala'Kraoth":[540,70],
"Alladell Village":[381,596],"Refara's Sound":[497,709],"Curse Cleansing Pool":[303,671],Wmgroth:[476,688],Applegrove:[449,480],"The Matron’s Henge":[485,529],"South Bishri, Airship Port & Customs Gate":[444,479],"Lodeli Woods":[340,631],"The Healing Garden":[390,677],"The Ruins of M’lyrna":[496,641],Mycothra:[431,621],"Eraza Town":[601,520],Glymergloom:[506,514],"Ignis Volcano":[571,527],"The Spear of Aelphi":[391,565],"The Dreamgorge":[311,668],
"Desrosiers Estate":[36,602],"Unnamed border desert":[194,368],"Vaitiare Town":[251,614],"Cipactli Forest":[275,450],"Monster Tamer Estate":[265,444],"Gnollbone Village":[121,356],"Vaitaire's Wonderful Waters":[250,616],"Xi'en Mountain":[245,555],"Qinghe Village":[206,683],
"Abandoned Island Town":[390,427],"Crustanton, Library":[426,460],"Amaru's Bathhouse of Miracles":[348,454],"Wise Owl Library":[351,455],"MAGE MANOR MAGNIFIQUE":[342,461],"Ethereal Luminary":[361,501],Myathevale:[114,166],"Railworker's Crossing":[566,687],"Third Factory Street":[575,691],Shire:[550,678],"Robotics & Steelwork Inc.":[576,695],"The Slippery Soaperation":[572,695],Brasshaven:[546,721],
"Bloody Bohemia":[630,416],"Ryken Adventurer's Guild":[585,385],"The Imperial Logia Academy of Ryken":[582,383],"Garanth Barony":[584,370],"Sylvarin":[554,414],"Nightshade County":[623,389],"Ironwright County":[624,363]
}
// Optional entries share the same discovery, map, search and origin indexes.
// {name, country: 'ryke', x, y, type, lines: [...], tags: [...], parent, url}
const additions=[
 ['Yang Province','east',782,393,'Region','Yang Province'],
 ["Qilan's Crescent",'east',775,408,'Landscape',"Qilan's Crescent",'Guifei City'],
 ['Hisuzuki','republic',437,309,'Settlement','The populated area is known as Hisuzuki','Shi Shogunate of the Ginji Domain'],
 ['Konpeki no shinju','republic',628,108,'Settlement','Konpeki no shinju and other settlements'],
 ['The Great Skra','sky',null,null,'Landmark','A grand library in the Sky Kingdom'],
 ['The Bloody Defiance','ryke',582,387,'Landmark','Located within The Underbelly','The Underbelly'],
 ['Secret Prison','ryke',584,387,'Landmark','Secret Prison','The Underbelly'],
 ['Xianmu Province','west',208,678,'Region','Nestled among the hills of Xianmu Province'],
 ['The Celestine Spring','ryke',557,394,'Landmark','The Celestine Spring','The Celestine Academy for Seekers of Lore and Legends'],
 ['Museum of Lore and Legends','ryke',554,396,'Landmark','Museum of Lore and Legends','The Celestine Academy for Seekers of Lore and Legends'],
 ['Feasting Hall of Champions','ryke',554,394,'Landmark','Feasting Hall of Champions','The Celestine Academy for Seekers of Lore and Legends'],
 ['Sun Court','ryke',602,410,'Landmark','Sun Court','Osun'],
 ['Shrine of Ringo','ryke',632,411,'Landmark','Shrine of Ringo','Caelia Barony'],
 ['Sootspire Hill','ryke',642,403,'Landscape','Sootspire Hill','Sootspire']
].map(([name,country,x,y,type,phrase,parent])=>{
 const id=['Shrine of Ringo','Sootspire Hill'].includes(name)?'caelia':country
 const lines=library[id].lines,j=lines.findIndex(l=>l.includes(phrase))
 return {name,country,x,y,type,lines:j<0?[]:lines.slice(j,j+3),...(parent?{parent}:{}),url:'https://docs.google.com/document/d/181IiajpVkWnGqRkUgeKhGYo0gM7b-NB2CTfm7CaTfUE/edit?tab='+library[id].tab}
})
const upbringing={
ryke:'Growing up in the Protectorate can mean village trades under a local baron or life among Ryken’s river merchants, guilds and academies. County and duchy ties shape who governs daily life.',
east:'The eastern mountains separate the empire from much of the continent. Human imperial society, the aftermath of war and port commerce around Otenzel shape very different childhoods.',
republic:'Shogunates and clans shape local identity. A family might live by coastal fishing, rice cultivation, a shrine community or trade through the passes. Customs vary between domains.',
'fae-see':'The See’s sacred forests and religious institutions shape much of Fae life. Healing, pilgrimage and forest traditions coexist with the international traffic of Bishri.',
west:'Caste shapes education, work and legal standing. Beast taming, maritime trade and powerful guilds are common influences. Enslavement is institutionalized and status sharply limits opportunity.',
lake:'Independent underwater city-states cooperate against shared dangers. Aquatic communities organize work and worship around the lake’s currents and seasonal changes.',
duchy:'Magical engineering, scholarship and commerce meet in Roran. Aslan draws students and traders, while rural communities live between forest, plains and the advancing desert.',
kingdom:'Rotia’s cooler northern lands are governed by noble houses. River trade, seasonal settlements, faith and proximity to the frontier can all shape family life.',
widersia:'Industrial production and engineering shape the rhythm of daily life. Workshops, railways and construct labor connect the communities around Clockhaven.',
sky:'The floating islands move and are often concealed by clouds. The Hallson Tribe is documented, but customs across the entire Sky Nation remain sparsely described.'
}
