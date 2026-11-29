// Firebreak knowledge base: everyday items that hide batteries.
// Every verdict the app shows comes from one of these entries, so it can be read, checked and corrected.
//
// Energy (Wh) values are typical figures for common models (capacity × nominal voltage), used only for the
// impact estimate; they are deliberately conservative and labelled "typical" in the UI.

export type Chem =
  | 'li-ion'      // rechargeable lithium-ion / lithium-polymer pack: thermal runaway when crushed or punctured
  | 'li-metal'    // primary lithium (coin cells like CR2032, lithium AA): can short and ignite, ingestion hazard
  | 'alkaline'    // AA/AAA/9V alkaline: low fire risk, but 9V and loose cells can short and heat up
  | 'nimh'        // rechargeable nickel-metal hydride AA/AAA
  | 'button'      // silver-oxide / zinc-air / alkaline button cells (watches, hearing aids)
  | 'lead-acid'
  | 'none';       // usually mains-only: no battery, but still an electrical (WEEE) item

/** 0 none · 1 low · 2 moderate · 3 high (rechargeable lithium that can go into thermal runaway). */
export type Risk = 0 | 1 | 2 | 3;

export type Route =
  | 'battery'     // battery drop-off (supermarket / shop collection points, recycling centre)
  | 'weee'        // small electricals collection (recycling centre, retailer take-back, kerbside where offered)
  | 'vape'        // vape take-back at the shop that sells them, or a battery / electricals point
  | 'large-li'    // e-bike / e-scooter / power-tool packs: recycling centre or specialist, never the household bin
  | 'hazardous';  // damaged / swollen batteries: isolate, call the recycling centre

export interface Item {
  id: string;
  name: string;
  aliases: string[];
  category: 'vaping' | 'cards & gifts' | 'toys' | 'personal care' | 'audio' | 'wearables' | 'phones & computing' | 'home' | 'tools & mobility' | 'loose batteries' | 'health' | 'outdoor & lighting';
  chem: Chem;
  /** How likely a battery is inside (0..1). Below 0.5 = "sometimes". */
  likelihood: number;
  hidden: boolean;          // battery is sealed in / not obvious to the owner
  removable: boolean;       // designed to be taken out by the user
  whTypical: number;        // typical stored energy, Wh
  risk: Risk;
  route: Route;
  tip?: string;             // the one thing people get wrong about this item
  prompts: string[];        // CLIP zero-shot prompts ("a photo of …")
}

const I = (x: Item) => x;

export const ITEMS: Item[] = [
  // ---- vaping
  I({ id: 'vape-disposable', name: 'Disposable vape', aliases: ['vape', 'e-cig', 'e-cigarette', 'elf bar', 'lost mary', 'puff bar', 'geek bar', 'vape pen'], category: 'vaping',
    chem: 'li-ion', likelihood: 0.99, hidden: true, removable: false, whTypical: 2, risk: 3, route: 'vape',
    tip: 'Every disposable vape contains a lithium-ion battery. Never bin it, even when it is "empty".',
    prompts: ['a disposable vape', 'a colourful e-cigarette vape bar', 'a small disposable vape with a mouthpiece'] }),
  I({ id: 'vape-pod', name: 'Refillable vape / pod kit', aliases: ['pod vape', 'vape kit', 'vape mod', 'juul'], category: 'vaping',
    chem: 'li-ion', likelihood: 0.98, hidden: true, removable: false, whTypical: 4, risk: 3, route: 'vape',
    prompts: ['a refillable pod vape device', 'a vape mod with a tank and a small display', 'an electronic cigarette'] }),
  I({ id: 'vape-cartridge', name: 'Vape pod / cartridge (empty)', aliases: ['vape pod', 'cartridge', 'pod', 'coil'], category: 'vaping',
    chem: 'none', likelihood: 0.1, hidden: false, removable: false, whTypical: 0, risk: 0, route: 'vape',
    tip: 'Most replacement pods have no battery, but some all-in-one "prefilled pod" systems do. If it has a charging port, treat it as a vape.',
    prompts: ['an empty vape cartridge pod'] }),

  // ---- cards & gifts
  I({ id: 'musical-card', name: 'Singing / musical greeting card', aliases: ['birthday card', 'musical card', 'singing card', 'sound card', 'greeting card with music'], category: 'cards & gifts',
    chem: 'li-metal', likelihood: 0.95, hidden: true, removable: true, whTypical: 0.3, risk: 2, route: 'battery',
    tip: 'Tear out the sound module (a small flat pad with coin cells) and take it to a battery point; the card itself can go in paper recycling.',
    prompts: ['a musical greeting card', 'a birthday card with a sound chip', 'a small sound module circuit board with a speaker and button cells'] }),
  I({ id: 'light-up-card', name: 'Light-up card or gift bag', aliases: ['led card', 'christmas card with lights'], category: 'cards & gifts',
    chem: 'li-metal', likelihood: 0.9, hidden: true, removable: true, whTypical: 0.3, risk: 2, route: 'battery',
    prompts: ['a greeting card with LED lights'] }),
  I({ id: 'fairy-lights-battery', name: 'Battery fairy lights', aliases: ['fairy lights', 'string lights', 'christmas lights', 'led lights'], category: 'cards & gifts',
    chem: 'alkaline', likelihood: 0.7, hidden: false, removable: true, whTypical: 3.6, risk: 1, route: 'weee',
    tip: 'Take the AA/AAA cells out for the battery point; the lights go to small electricals. Some newer sets have a built-in USB rechargeable pack.',
    prompts: ['battery powered fairy lights'] }),

  // ---- toys
  I({ id: 'light-up-shoes', name: 'Light-up trainers', aliases: ['light up shoes', 'led shoes', 'flashing shoes', 'kids shoes with lights'], category: 'toys',
    chem: 'li-ion', likelihood: 0.95, hidden: true, removable: false, whTypical: 1, risk: 2, route: 'weee',
    tip: 'The battery is sealed in the sole. Take them to small electricals, not textiles or the bin.',
    prompts: ['children\'s light-up trainers with LEDs in the sole'] }),
  I({ id: 'plush-sound', name: 'Talking / musical soft toy', aliases: ['talking teddy', 'singing plush', 'sound toy', 'interactive toy'], category: 'toys',
    chem: 'alkaline', likelihood: 0.85, hidden: true, removable: true, whTypical: 3.6, risk: 1, route: 'weee',
    prompts: ['a talking teddy bear toy', 'an interactive plush toy'] }),
  I({ id: 'rc-car', name: 'Remote-control car or toy', aliases: ['rc car', 'remote control car', 'toy car', 'rc toy'], category: 'toys',
    chem: 'li-ion', likelihood: 0.85, hidden: false, removable: true, whTypical: 7, risk: 3, route: 'weee',
    tip: 'Many now use a rechargeable lithium pack. Remove it and tape the connector before recycling.',
    prompts: ['a remote control toy car'] }),
  I({ id: 'drone', name: 'Toy drone', aliases: ['drone', 'quadcopter'], category: 'toys',
    chem: 'li-ion', likelihood: 0.99, hidden: false, removable: true, whTypical: 10, risk: 3, route: 'weee',
    tip: 'LiPo drone batteries are especially fire-prone when puffed. A swollen pack is hazardous waste.',
    prompts: ['a small toy drone quadcopter'] }),
  I({ id: 'kids-electronic-toy', name: 'Electronic learning toy', aliases: ['toy laptop', 'learning toy', 'electronic toy', 'toy phone'], category: 'toys',
    chem: 'alkaline', likelihood: 0.9, hidden: false, removable: true, whTypical: 3.6, risk: 1, route: 'weee',
    prompts: ['a children\'s electronic learning toy'] }),
  I({ id: 'game-controller', name: 'Game controller', aliases: ['controller', 'gamepad', 'joypad', 'ps5 controller', 'xbox controller', 'switch joycon', 'joy-con'], category: 'toys',
    chem: 'li-ion', likelihood: 0.85, hidden: true, removable: false, whTypical: 4, risk: 3, route: 'weee',
    prompts: ['a wireless video game controller'] }),
  I({ id: 'hoverboard', name: 'Hoverboard', aliases: ['self-balancing scooter', 'balance board'], category: 'tools & mobility',
    chem: 'li-ion', likelihood: 1, hidden: true, removable: false, whTypical: 150, risk: 3, route: 'large-li',
    prompts: ['a hoverboard'] }),

  // ---- personal care
  I({ id: 'electric-toothbrush', name: 'Electric toothbrush', aliases: ['toothbrush', 'sonic toothbrush', 'oral-b', 'sonicare'], category: 'personal care',
    chem: 'li-ion', likelihood: 0.9, hidden: true, removable: false, whTypical: 2.5, risk: 2, route: 'weee',
    tip: 'Older and cheap models may use NiMH or AA cells; either way it is an electrical item, not bathroom waste.',
    prompts: ['an electric toothbrush', 'an electric toothbrush with a round brush head', 'an electric toothbrush on its charging stand'] }),
  I({ id: 'shaver', name: 'Electric shaver / trimmer', aliases: ['shaver', 'razor', 'beard trimmer', 'hair clippers', 'epilator', 'trimmer'], category: 'personal care',
    chem: 'li-ion', likelihood: 0.85, hidden: true, removable: false, whTypical: 3, risk: 2, route: 'weee',
    prompts: ['an electric shaver', 'a beard trimmer', 'a rotary electric shaver head'] }),
  I({ id: 'cordless-straightener', name: 'Cordless hair straightener / curler', aliases: ['cordless straightener', 'hair curler', 'travel straightener'], category: 'personal care',
    chem: 'li-ion', likelihood: 0.95, hidden: true, removable: false, whTypical: 18, risk: 3, route: 'weee',
    prompts: ['a cordless hair straightener'] }),
  I({ id: 'hair-dryer', name: 'Hair dryer (corded)', aliases: ['hairdryer', 'blow dryer'], category: 'personal care',
    chem: 'none', likelihood: 0.02, hidden: false, removable: false, whTypical: 0, risk: 0, route: 'weee',
    tip: 'No battery, but still a small electrical: recycle it, don\'t bin it.',
    prompts: ['a hair dryer with a power cord'] }),
  I({ id: 'massage-gun', name: 'Massage gun', aliases: ['percussion massager', 'theragun'], category: 'personal care',
    chem: 'li-ion', likelihood: 0.99, hidden: true, removable: false, whTypical: 25, risk: 3, route: 'weee',
    prompts: ['a massage gun'] }),
  I({ id: 'electric-lighter', name: 'Rechargeable electric lighter', aliases: ['arc lighter', 'plasma lighter', 'usb lighter'], category: 'home',
    chem: 'li-ion', likelihood: 0.99, hidden: true, removable: false, whTypical: 1, risk: 3, route: 'weee',
    prompts: ['a rechargeable USB arc lighter'] }),

  // ---- audio
  I({ id: 'earbuds', name: 'Wireless earbuds + case', aliases: ['earbuds', 'airpods', 'earphones', 'wireless headphones', 'tws', 'buds'], category: 'audio',
    chem: 'li-ion', likelihood: 1, hidden: true, removable: false, whTypical: 2, risk: 3, route: 'weee',
    tip: 'Both the buds and the charging case hold lithium cells. A lost single bud still needs a battery point.',
    prompts: ['wireless earbuds in a charging case'] }),
  I({ id: 'headphones', name: 'Bluetooth headphones', aliases: ['headphones', 'headset', 'over-ear headphones', 'noise cancelling headphones'], category: 'audio',
    chem: 'li-ion', likelihood: 0.9, hidden: true, removable: false, whTypical: 3, risk: 3, route: 'weee',
    prompts: ['over-ear bluetooth headphones', 'neckband bluetooth earphones with a cable', 'wireless sports earphones'] }),
  I({ id: 'bluetooth-speaker', name: 'Portable Bluetooth speaker', aliases: ['speaker', 'jbl', 'portable speaker', 'boombox'], category: 'audio',
    chem: 'li-ion', likelihood: 0.95, hidden: true, removable: false, whTypical: 12, risk: 3, route: 'weee',
    prompts: ['a portable bluetooth speaker', 'a rugged cylindrical wireless speaker'] }),

  // ---- wearables
  I({ id: 'smartwatch', name: 'Smartwatch / fitness tracker', aliases: ['smartwatch', 'apple watch', 'fitbit', 'fitness band', 'activity tracker'], category: 'wearables',
    chem: 'li-ion', likelihood: 1, hidden: true, removable: false, whTypical: 1, risk: 2, route: 'weee',
    prompts: ['a smartwatch', 'a fitness tracker band'] }),
  I({ id: 'watch', name: 'Quartz wristwatch', aliases: ['watch', 'wristwatch'], category: 'wearables',
    chem: 'button', likelihood: 0.9, hidden: true, removable: true, whTypical: 0.05, risk: 1, route: 'battery',
    prompts: ['an analogue wristwatch'] }),
  I({ id: 'smart-ring', name: 'Smart ring', aliases: ['oura ring', 'smart ring'], category: 'wearables',
    chem: 'li-ion', likelihood: 1, hidden: true, removable: false, whTypical: 0.1, risk: 2, route: 'weee',
    prompts: ['a smart ring wearable'] }),
  I({ id: 'heated-clothing', name: 'Heated jacket / gloves / socks', aliases: ['heated jacket', 'heated gloves', 'heated socks', 'heated vest'], category: 'wearables',
    chem: 'li-ion', likelihood: 0.95, hidden: true, removable: true, whTypical: 25, risk: 3, route: 'weee',
    tip: 'Take the power bank pack out before donating or textile-recycling the garment.',
    prompts: ['a heated jacket with a battery pack'] }),

  // ---- phones & computing
  I({ id: 'phone', name: 'Mobile phone', aliases: ['phone', 'smartphone', 'iphone', 'android', 'mobile'], category: 'phones & computing',
    chem: 'li-ion', likelihood: 1, hidden: true, removable: false, whTypical: 15, risk: 3, route: 'weee',
    tip: 'Wipe it first. Many retailers and charities take phones back.',
    prompts: ['a smartphone', 'a smartphone with a touchscreen', 'a person holding a smartphone'] }),
  I({ id: 'laptop', name: 'Laptop', aliases: ['laptop', 'notebook', 'macbook', 'chromebook'], category: 'phones & computing',
    chem: 'li-ion', likelihood: 1, hidden: true, removable: false, whTypical: 55, risk: 3, route: 'weee',
    prompts: ['a laptop computer', 'an open laptop with a keyboard and screen'] }),
  I({ id: 'tablet', name: 'Tablet / e-reader', aliases: ['tablet', 'ipad', 'kindle', 'e-reader', 'kobo'], category: 'phones & computing',
    chem: 'li-ion', likelihood: 1, hidden: true, removable: false, whTypical: 25, risk: 3, route: 'weee',
    prompts: ['a tablet computer', 'an e-reader'] }),
  I({ id: 'power-bank', name: 'Power bank', aliases: ['powerbank', 'portable charger', 'battery pack', 'mophie', 'anker'], category: 'phones & computing',
    chem: 'li-ion', likelihood: 1, hidden: false, removable: false, whTypical: 37, risk: 3, route: 'battery',
    tip: 'A 10,000 mAh power bank stores ~37 Wh: one of the most dangerous things you can put in a bin.',
    prompts: ['a portable power bank charger'] }),
  I({ id: 'battery-phone-case', name: 'Battery phone case', aliases: ['charging case', 'battery case'], category: 'phones & computing',
    chem: 'li-ion', likelihood: 1, hidden: true, removable: false, whTypical: 10, risk: 3, route: 'weee',
    prompts: ['a phone case with a built-in battery'] }),
  I({ id: 'mouse-keyboard', name: 'Wireless mouse / keyboard', aliases: ['mouse', 'keyboard', 'wireless mouse', 'wireless keyboard'], category: 'phones & computing',
    chem: 'alkaline', likelihood: 0.85, hidden: false, removable: true, whTypical: 3.6, risk: 1, route: 'weee',
    tip: 'Many newer ones are rechargeable lithium. Check for a USB port.',
    prompts: ['a wireless computer mouse'] }),
  I({ id: 'camera', name: 'Digital camera / action camera', aliases: ['camera', 'gopro', 'action cam', 'dashcam'], category: 'phones & computing',
    chem: 'li-ion', likelihood: 1, hidden: false, removable: true, whTypical: 7, risk: 3, route: 'weee',
    prompts: ['a digital camera', 'an action camera'] }),
  I({ id: 'charger-cable', name: 'Charger / cable', aliases: ['charger', 'cable', 'usb cable', 'plug', 'adapter', 'wireless charger'], category: 'phones & computing',
    chem: 'none', likelihood: 0.02, hidden: false, removable: false, whTypical: 0, risk: 0, route: 'weee',
    tip: 'No battery (unless it is a power bank). Small electricals, not the bin.',
    prompts: ['a phone charger and cable'] }),

  // ---- home
  I({ id: 'remote', name: 'TV remote', aliases: ['remote', 'remote control', 'tv remote', 'clicker'], category: 'home',
    chem: 'alkaline', likelihood: 0.95, hidden: false, removable: true, whTypical: 3.6, risk: 1, route: 'weee',
    prompts: ['a TV remote control'] }),
  I({ id: 'car-key', name: 'Car key fob / tracker tag', aliases: ['key fob', 'car key', 'airtag', 'tile tracker', 'tracker'], category: 'home',
    chem: 'li-metal', likelihood: 0.99, hidden: true, removable: true, whTypical: 0.7, risk: 2, route: 'battery',
    tip: 'Coin cells are a serious swallowing hazard for children: tape both sides before taking them to a battery point.',
    prompts: ['a car key fob', 'a bluetooth tracker tag'] }),
  I({ id: 'smoke-alarm', name: 'Smoke / CO alarm', aliases: ['smoke alarm', 'smoke detector', 'carbon monoxide alarm', 'co alarm'], category: 'home',
    chem: 'li-metal', likelihood: 0.95, hidden: true, removable: false, whTypical: 4, risk: 2, route: 'weee',
    tip: '10-year alarms have a sealed lithium battery. Some ionisation alarms also contain a tiny radioactive source: return to the manufacturer or recycling centre.',
    prompts: ['a ceiling smoke alarm'] }),
  I({ id: 'kitchen-scale', name: 'Digital kitchen / bathroom scale', aliases: ['scale', 'scales', 'bathroom scale', 'kitchen scale'], category: 'home',
    chem: 'li-metal', likelihood: 0.9, hidden: true, removable: true, whTypical: 0.7, risk: 2, route: 'weee',
    prompts: ['a digital kitchen scale'] }),
  I({ id: 'handheld-fan', name: 'Handheld / neck fan', aliases: ['fan', 'mini fan', 'neck fan', 'usb fan', 'handheld fan'], category: 'home',
    chem: 'li-ion', likelihood: 0.95, hidden: true, removable: false, whTypical: 7, risk: 3, route: 'weee',
    prompts: ['a handheld portable fan'] }),
  I({ id: 'robot-vacuum', name: 'Robot / cordless vacuum', aliases: ['robot vacuum', 'roomba', 'cordless vacuum', 'stick vacuum', 'dyson'], category: 'home',
    chem: 'li-ion', likelihood: 1, hidden: true, removable: true, whTypical: 40, risk: 3, route: 'weee',
    prompts: ['a robot vacuum cleaner', 'a cordless stick vacuum'] }),
  I({ id: 'baby-monitor', name: 'Baby monitor', aliases: ['baby monitor', 'baby camera'], category: 'home',
    chem: 'li-ion', likelihood: 0.85, hidden: true, removable: false, whTypical: 5, risk: 3, route: 'weee',
    prompts: ['a baby monitor'] }),
  I({ id: 'led-candle', name: 'LED candle / tea light', aliases: ['led candle', 'flameless candle', 'tea light', 'fake candle'], category: 'home',
    chem: 'li-metal', likelihood: 0.95, hidden: true, removable: true, whTypical: 0.7, risk: 2, route: 'battery',
    prompts: ['an LED flameless tea light candle'] }),
  I({ id: 'electric-blanket', name: 'Electric blanket / kettle / toaster', aliases: ['electric blanket', 'kettle', 'toaster', 'iron'], category: 'home',
    chem: 'none', likelihood: 0.01, hidden: false, removable: false, whTypical: 0, risk: 0, route: 'weee',
    tip: 'No battery. Still a small electrical.',
    prompts: ['an electric kettle'] }),

  // ---- health
  I({ id: 'thermometer', name: 'Digital thermometer', aliases: ['thermometer', 'fever thermometer'], category: 'health',
    chem: 'button', likelihood: 0.95, hidden: true, removable: true, whTypical: 0.05, risk: 1, route: 'battery',
    prompts: ['a digital fever thermometer with a small screen'] }),
  I({ id: 'glucose-sensor', name: 'Glucose sensor (CGM)', aliases: ['cgm', 'glucose sensor', 'freestyle libre', 'dexcom', 'libre sensor'], category: 'health',
    chem: 'button', likelihood: 0.95, hidden: true, removable: false, whTypical: 0.1, risk: 1, route: 'weee',
    tip: 'Check the manufacturer\'s take-back scheme first; the applicator may be sharps waste.',
    prompts: ['a round continuous glucose monitor sensor patch worn on an arm'] }),
  I({ id: 'hearing-aid', name: 'Hearing aid', aliases: ['hearing aid', 'hearing aids'], category: 'health',
    chem: 'button', likelihood: 1, hidden: true, removable: true, whTypical: 0.2, risk: 1, route: 'battery',
    tip: 'Rechargeable models hold a small lithium-ion cell: return to your audiologist.',
    prompts: ['a tiny behind-the-ear hearing aid'] }),
  I({ id: 'breast-pump', name: 'Portable breast pump', aliases: ['breast pump', 'wearable pump'], category: 'health',
    chem: 'li-ion', likelihood: 0.95, hidden: true, removable: false, whTypical: 8, risk: 3, route: 'weee',
    prompts: ['a wearable breast pump'] }),

  // ---- outdoor & lighting
  I({ id: 'bike-light', name: 'Bike light / head torch', aliases: ['bike light', 'head torch', 'headlamp', 'torch', 'flashlight'], category: 'outdoor & lighting',
    chem: 'li-ion', likelihood: 0.85, hidden: true, removable: false, whTypical: 3, risk: 2, route: 'weee',
    prompts: ['a bicycle light', 'a head torch'] }),
  I({ id: 'solar-garden-light', name: 'Solar garden light', aliases: ['solar light', 'garden light', 'solar lamp'], category: 'outdoor & lighting',
    chem: 'nimh', likelihood: 0.95, hidden: true, removable: true, whTypical: 1.5, risk: 1, route: 'weee',
    tip: 'There is a rechargeable AA cell under the solar panel: pop it out for the battery point.',
    prompts: ['a solar powered garden stake light'] }),
  I({ id: 'ebike-battery', name: 'E-bike / e-scooter (or its battery)', aliases: ['e-bike', 'ebike', 'e-scooter', 'electric scooter', 'electric bike', 'scooter battery'], category: 'tools & mobility',
    chem: 'li-ion', likelihood: 1, hidden: false, removable: true, whTypical: 500, risk: 3, route: 'large-li',
    tip: 'Hundreds of Wh: never in any bin. Recycling centres and bike shops take them; a damaged pack needs specialist handling.',
    prompts: ['an electric bike battery', 'an electric scooter'] }),
  I({ id: 'power-tool-battery', name: 'Cordless power tool / battery', aliases: ['drill', 'cordless drill', 'tool battery', 'drill battery', 'strimmer', 'leaf blower'], category: 'tools & mobility',
    chem: 'li-ion', likelihood: 1, hidden: false, removable: true, whTypical: 54, risk: 3, route: 'large-li',
    prompts: ['a cordless power drill with a battery pack', 'a person using a cordless drill'] }),
  I({ id: 'car-battery', name: 'Car battery', aliases: ['car battery', 'lead acid', '12v battery'], category: 'tools & mobility',
    chem: 'lead-acid', likelihood: 1, hidden: false, removable: true, whTypical: 600, risk: 2, route: 'large-li',
    prompts: ['a car battery'] }),

  // ---- loose batteries
  I({ id: 'loose-aa', name: 'Loose AA / AAA batteries', aliases: ['aa', 'aaa', 'batteries', 'battery', 'duracell', 'energizer', 'double a', 'triple a'], category: 'loose batteries',
    chem: 'alkaline', likelihood: 1, hidden: false, removable: true, whTypical: 3.6, risk: 1, route: 'battery',
    tip: 'Lithium AA cells (marked "lithium") carry more risk than alkaline. Collect in a jar, take to a battery point.',
    prompts: ['a pile of AA batteries', 'a single cylindrical AA battery', 'alkaline AA batteries'] }),
  I({ id: 'loose-9v', name: '9V battery', aliases: ['9v', '9 volt', 'pp3'], category: 'loose batteries',
    chem: 'alkaline', likelihood: 1, hidden: false, removable: true, whTypical: 5, risk: 2, route: 'battery',
    tip: 'Both terminals sit side by side: a paperclip or foil can short them and start a fire. Always tape the top.',
    prompts: ['a 9 volt battery', 'a rectangular 9 volt battery with snap terminals on top'] }),
  I({ id: 'coin-cell', name: 'Coin / button cell', aliases: ['coin cell', 'button battery', 'cr2032', 'lr44', 'watch battery'], category: 'loose batteries',
    chem: 'li-metal', likelihood: 1, hidden: false, removable: true, whTypical: 0.7, risk: 2, route: 'battery',
    tip: 'Tape both sides. Coin cells can badly injure a child within hours if swallowed.',
    prompts: ['a lithium coin cell battery', 'a flat round silver button battery', 'coin cell batteries in a blister pack'] }),
  I({ id: 'loose-li-ion', name: 'Loose lithium-ion cell (18650 etc.)', aliases: ['18650', 'lithium battery', 'li-ion battery', 'lipo', 'phone battery', 'laptop battery'], category: 'loose batteries',
    chem: 'li-ion', likelihood: 1, hidden: false, removable: true, whTypical: 11, risk: 3, route: 'battery',
    prompts: ['a cylindrical 18650 lithium-ion cell', 'a flat lithium polymer battery'] }),
  I({ id: 'swollen-battery', name: 'Swollen / damaged battery or device', aliases: ['swollen battery', 'puffed battery', 'bulging battery', 'damaged battery', 'hot battery', 'smoking battery'], category: 'loose batteries',
    chem: 'li-ion', likelihood: 1, hidden: false, removable: false, whTypical: 15, risk: 3, route: 'hazardous',
    tip: 'Do not charge, press or puncture it. Put it outside on a non-flammable surface (or in sand) and call your recycling centre.',
    prompts: ['a swollen bulging lithium battery'] }),
];

export const byId = new Map(ITEMS.map((i) => [i.id, i]));

export const CHEM_LABEL: Record<Chem, string> = {
  'li-ion': 'Lithium-ion (rechargeable)', 'li-metal': 'Lithium coin / primary cell', alkaline: 'Alkaline', nimh: 'NiMH rechargeable',
  button: 'Button cell', 'lead-acid': 'Lead-acid', none: 'No battery (usually)',
};
export const RISK_LABEL: Record<Risk, string> = { 0: 'No battery', 1: 'Low fire risk', 2: 'Moderate fire risk', 3: 'High fire risk' };
export const ROUTE_LABEL: Record<Route, string> = {
  battery: 'Battery drop-off point', weee: 'Small electricals recycling', vape: 'Vape take-back or battery point',
  'large-li': 'Recycling centre or specialist (large battery)', hazardous: 'Hazardous: isolate and call your recycling centre',
};
