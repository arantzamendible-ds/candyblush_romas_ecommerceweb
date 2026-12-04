/* ==========================================================================
   CANDY BLUSH & ROMA'S BEAUTY — SPA Multi-View + Medicube + SQLite A/B Flows
   ========================================================================== */

(function () {
  'use strict';

  const FREE_SHIPPING_THRESHOLD = 75;
  const FALLBACK_BCV_RATE = 930;
  const BCV_CACHE_KEY = 'candyblush_bcv_rate_v1';
  const BCV_DIRECT_API_URL = 'https://ve.dolarapi.com/v1/dolares/oficial';
  const VIP_COUPON_CODE = 'GLOW15';
  const VIP_COUPON_RATE = 0.15;

  const VALID_VIEWS = ['inicio', 'tienda', 'kits', 'cursos', 'nosotros', 'club-glow', 'asesoria'];

  const SHIPPING_CITIES = {
    'Lechería / Puerto La Cruz': { cost: 2.0, eta: 'Delivery local 24h', courier: 'Delivery Local Lechería / Retiro en Estudio' },
    Barcelona: { cost: 3.0, eta: 'Delivery 24h', courier: 'Delivery Anzoátegui / Zoom / MRW' },
    Caracas: { cost: 5.0, eta: '24–48h hábiles', courier: 'Zoom / MRW / Tealca Asegurado' },
    Valencia: { cost: 5.0, eta: '24–48h hábiles', courier: 'Zoom / MRW / Tealca Asegurado' },
    Maracay: { cost: 5.0, eta: '24–48h hábiles', courier: 'Zoom / MRW / Tealca Asegurado' },
    Barquisimeto: { cost: 5.0, eta: '24–48h hábiles', courier: 'Zoom / MRW / Tealca Asegurado' },
    Maracaibo: { cost: 6.5, eta: '48–72h hábiles', courier: 'Zoom / MRW / Tealca Asegurado' },
    'San Cristóbal': { cost: 6.5, eta: '48–72h hábiles', courier: 'Zoom / MRW / Tealca Asegurado' },
    'Mérida': { cost: 6.5, eta: '48–72h hábiles', courier: 'Zoom / MRW / Tealca Asegurado' },
    'Puerto Ordaz': { cost: 6.5, eta: '48–72h hábiles', courier: 'Zoom / MRW / Tealca Asegurado' },
    'Otras ciudades': { cost: 6.5, eta: '48–72h hábiles', courier: 'Zoom / MRW / Tealca Asegurado' },
  };

  // =========================================================================
  // CATÁLOGO OFICIAL MEDICUBE (24 PRODUCTOS DE SKINCARE COREANO MARCA MEDICUBE.docx)
  // =========================================================================
  const MEDICUBE_PRODUCTS = [
    {
      id: 'med-1',
      brand: 'Medicube',
      name: 'PDRN Pink Peptide Serum 30ml',
      category: 'Sérums y Esencias',
      skinTypes: ['Grasa', 'Mixta', 'Seca', 'Sensible'],
      price: 35,
      line: 'pdrn',
      visualType: 'serum',
      techNote: 'PDRN Salmón · Péptidos · Vitamina B12',
      summary: 'Serum regenerador rosado con PDRN de ADN de salmón y complejo de péptidos que devuelve firmeza, elasticidad y luminosidad.',
      benefits: [
        'Estimula la regeneración celular y fortalece la barrera cutánea reduciendo arrugas y flacidez.',
        'Complejo de péptidos que impulsa la producción natural de colágeno y elastina.',
        'Niacinamida y raíz de cúrcuma para reducir manchas e hiperpigmentación.',
        'Ácido hialurónico y albahaca sagrada para hidratar y calmar piel sensible sin sensación pegajosa.',
      ],
      usage: 'Aplica 2 a 3 gotas mañana y noche después del tónico, dando suaves toques hasta absorber.',
      asset: '/assets-medicube/med-01-pdrn-pink-peptide-serum.jpg',
    },
    {
      id: 'med-2',
      brand: 'Medicube',
      name: 'PDRN Pink Collagen Gel Mask',
      category: 'Mascarillas y Parches',
      skinTypes: ['Mixta', 'Seca', 'Sensible'],
      price: 7,
      line: 'pdrn',
      visualType: 'mask',
      techNote: 'Hidrogel Color Cambiante · PDRN + Colágeno',
      summary: 'Mascarilla de hidrogel rosa que se vuelve transparente tras 3–4 horas indicando absorción completa para efecto brillo de cristal.',
      benefits: [
        'Máxima regeneración celular con PDRN de salmón para una piel más resistente.',
        'Colágeno hidrolizado de bajo peso molecular que suaviza líneas de expresión.',
        'Niacinamida que unifica el tono, minimiza poros y aporta glass skin coreano.',
        'Hidratación de larga duración ideal para pieles opacas o deshidratadas.',
      ],
      usage: 'Coloca sobre el rostro limpio durante 3–4 horas o durante la noche hasta que se vuelva transparente.',
      asset: '/assets-medicube/med-02-pdrn-pink-collagen-gel-mask.png',
    },
    {
      id: 'med-3',
      brand: 'Medicube',
      name: 'PDRN Pink Collagen Volume Multi Balm 10g',
      category: 'Cremas y Bálsamos',
      skinTypes: ['Mixta', 'Seca', 'Sensible'],
      price: 36,
      line: 'pdrn',
      visualType: 'balm',
      techNote: '5% Volufiline · PDRN Liposomal · Colágeno 200Da',
      summary: 'El bálsamo viral en barra diseñado para devolver volumen a ojeras hundidas, mejillas, líneas de sonrisa y contorno de boca.',
      benefits: [
        'Efecto relleno visible gracias al 5% de Volufiline en zonas con pérdida de densidad.',
        'PDRN liposomal y colágeno de 200 daltons de penetración profunda.',
        'Péptidos, retinol y NAD para suavizar líneas finas y reafirmar.',
        'Vitamina E y Bisabolol para confort inmediato y acabado jugoso.',
      ],
      usage: 'Desliza directamente sobre la zona 1–2 veces al día o 30 minutos antes de eventos. Usa protector solar de día (contiene retinol).',
      asset: '/assets-medicube/med-03-pdrn-pink-collagen-volume-multi-balm.png',
    },
    {
      id: 'med-4',
      brand: 'Medicube',
      name: 'PDRN Pink Collagen Capsule Cream 55g',
      category: 'Cremas y Bálsamos',
      skinTypes: ['Grasa', 'Mixta', 'Seca', 'Sensible'],
      price: 36,
      line: 'pdrn',
      visualType: 'jar',
      techNote: 'Cápsulas Rosadas PDRN · Vitamina B12',
      summary: 'Crema en gel con cápsulas rosadas visibles de PDRN y colágeno que liberan nutrición antiedad al contacto sin sensación pesada.',
      benefits: [
        'Hidratación duradera en base gel combinada con nutrientes concentrados en cápsulas.',
        'Mejora notablemente la elasticidad y combate la flacidez en pieles maduras o fatigadas.',
        'Repara la barrera cutánea y aporta tono uniforme y luminoso.',
        'Absorción rápida sin acabado pegajoso; tono rosado natural por Vitamina B12.',
      ],
      usage: 'Mezcla suavemente las cápsulas con el gel en tu palma y masajea rostro y cuello mañana y noche.',
      asset: '/assets-medicube/med-04-pdrn-pink-collagen-capsule-cream.png',
    },
    {
      id: 'med-5',
      brand: 'Medicube',
      name: 'PDRN Pink Peptide Eye Cream 30ml',
      category: 'Cremas y Bálsamos',
      skinTypes: ['Mixta', 'Seca', 'Sensible'],
      price: 27,
      line: 'pdrn',
      visualType: 'tube',
      techNote: 'PDRN · 5 Péptidos · Triple Acción Mirada',
      summary: 'Tratamiento de alto rendimiento para mirada cansada: regenera, ilumina ojeras oscuras y reafirma párpados y patas de gallo.',
      benefits: [
        'PDRN que acelera la recuperación y densidad de la piel fina del contorno ocular.',
        'Efecto lifting de párpados con complejo de 5 péptidos.',
        'Mejora la microcirculación iluminando ojeras oscuras.',
        'Sella la humedad sin residuos grasos: perfecto bajo el corrector.',
      ],
      usage: 'Aplica a toques suaves en contorno de ojos, surcos nasogenianos y entrecejo (envase generoso de 30ml).',
      asset: '/assets-medicube/med-05-pdrn-pink-peptide-eye-cream.png',
    },
    {
      id: 'med-6',
      brand: 'Medicube',
      name: 'PDRN Pink Collagen Glow Jelly Mist Serum',
      category: 'Sérums y Esencias',
      skinTypes: ['Mixta', 'Seca', 'Sensible'],
      price: 20,
      line: 'pdrn',
      visualType: 'mist',
      techNote: 'Bruma Gelatinosa 2 en 1 · Glutatión + PDRN',
      summary: 'Bruma facial de doble textura gelatinosa que une la potencia de un sérum con la practicidad de un spray para brillo duradero.',
      benefits: [
        'Hidratación intensa para pieles mixtas y secas con acabado luminoso no pegajoso.',
        'Testado dermatológicamente, apto para pieles sensibles.',
        'PDRN + Colágeno + Glutatión + Ácido Hialurónico para firmeza y tono uniforme.',
      ],
      usage: 'Agita suavemente y pulveriza a 15–20 cm sobre el rostro limpio o sobre el maquillaje durante el día.',
      asset: '/assets-medicube/med-06-pdrn-pink-collagen-glow-jelly-mist.png',
    },
    {
      id: 'med-7',
      brand: 'Medicube',
      name: 'Medicube PDRN Pink Cica Soothing Toner 250ml',
      category: 'Tónicos y Pads',
      skinTypes: ['Grasa', 'Mixta', 'Sensible'],
      price: 19,
      line: 'pdrn',
      visualType: 'toner',
      techNote: 'PDRN + Centella Asiática · Calmante pH',
      summary: 'Tónico refrescante de 250ml que combina el poder reparador del PDRN con la acción calmante de la Centella Asiática.',
      benefits: [
        'Calma y fortalece la piel tras el estrés ambiental o irritaciones.',
        'Suaviza la textura y prepara la piel para absorber mejor sérums y cremas.',
        'Ideal para pieles sensibles, cansadas o con rojeces.',
      ],
      usage: 'Aplica con las manos limpias o algodón después de la limpieza facial, mañana y noche.',
      asset: '/assets-medicube/med-07-pdrn-pink-cica-soothing-toner.png',
    },
    {
      id: 'med-8',
      brand: 'Medicube',
      name: 'Medicube AGE-R Booster Pro Pink Edition',
      category: 'Dispositivos y Kits',
      skinTypes: ['Grasa', 'Mixta', 'Seca', 'Sensible'],
      price: 150,
      line: 'device',
      visualType: 'device',
      techNote: '4 Modos Spa · Microcorrientes + EMS + LED',
      summary: 'Dispositivo facial profesional 4 en 1 en edición rosa con modos Booster, Microcorrientes, Derma Shot EMS y Air Shot para poros.',
      benefits: [
        'Modo Booster: potencia la absorción profunda de tus sérums y cremas.',
        'Modo MC (Microcorrientes): efecto lifting y firmeza visible.',
        'Modo Derma Shot (EMS) y Air Shot para tonificar y refinar poros.',
        'Vibraciones sónicas, luces LED y conexión Bluetooth con app móvil AGE-R.',
      ],
      usage: 'Úsalo sobre piel limpia junto a tu sérum o gel conductor favorito de 5 a 10 minutos según el modo.',
      asset: '/assets-medicube/med-08-age-r-booster-pro-pink.png',
    },
    {
      id: 'med-9',
      brand: 'Medicube',
      name: 'Medicube PDRN Hydrating Gel Cleanser',
      category: 'Limpiadores',
      skinTypes: ['Grasa', 'Mixta', 'Seca', 'Sensible'],
      price: 50,
      line: 'pdrn',
      visualType: 'cleanser',
      techNote: 'Gel a Espuma · LHA + 5 Ceramidas + PDRN',
      summary: 'Limpiador facial suave e hidratante que elimina sebo e impurezas manteniendo el equilibrio de humedad sin tirantez.',
      benefits: [
        'Textura gel que se transforma en espuma ligera con PDRN y colágeno hidrolizado.',
        'Contiene LHA exfoliante suave para refinar textura sin irritar.',
        '5 tipos de ceramidas, pantenol, ácido hialurónico y aceite de baobab que cuidan la barrera.',
        'Niacinamida para un tono más uniforme y luminoso de uso diario.',
      ],
      usage: 'Espuma con agua tibia, masajea en círculos y aclara. Apto como segundo paso de doble limpieza AM y PM.',
      asset: '/assets-medicube/med-09-pdrn-hydrating-gel-cleanser.png',
    },
    {
      id: 'med-10',
      brand: 'Medicube',
      name: 'PDRN Pink Glutathione Capsule Cleansing Foam',
      category: 'Limpiadores',
      skinTypes: ['Grasa', 'Mixta'],
      price: 11,
      line: 'pdrn',
      visualType: 'cleanser',
      techNote: 'Glutatión · Niacinamida · 5 Ceramidas',
      summary: 'Espuma limpiadora cremosa que retira restos de maquillaje y sebo con cápsulas acondicionadoras iluminadoras.',
      benefits: [
        'Niacinamida y glutatión que promueven un tono fresco y luminoso.',
        'Sodium DNA, péptidos y colágeno hidrolizado revitalizantes.',
        '5 ceramidas, beta-glucano y ácido hialurónico para confort sin resecar.',
        'Gluconolactona y ácido glicólico para suavizar células muertas.',
      ],
      usage: 'Emulsiona una pequeña cantidad con agua, masajea el rostro evitando ojos y enjuaga con agua tibia.',
      asset: '/assets-medicube/med-10-pdrn-pink-glutathione-cleansing-foam.jpg',
    },
    {
      id: 'med-11',
      brand: 'Medicube',
      name: 'Medicube Kojic Acid Turmeric Brightening Gel Mask 28g',
      category: 'Mascarillas y Parches',
      skinTypes: ['Grasa', 'Mixta', 'Seca'],
      price: 7,
      line: 'kojic',
      visualType: 'mask',
      techNote: 'Ácido Kójico · Cúrcuma · Glass Skin Glow',
      summary: 'Mascarilla coreana de hidrogel iluminadora que se vuelve transparente al absorberse para combatir piel apagada y manchas.',
      benefits: [
        'Ácido kójico, extracto de cúrcuma y niacinamida que difuminan manchas pigmentarias.',
        'Hidratación profunda que unifica el tono desigual.',
        'Efecto Korean glass skin glow visible tras una sola aplicación.',
      ],
      usage: 'Aplica sobre la piel tonificada y deja actuar hasta que el hidrogel se torne transparente.',
      asset: '/assets-medicube/med-11-kojic-acid-turmeric-gel-mask.png',
    },
    {
      id: 'med-12',
      brand: 'Medicube',
      name: 'Medicube PDRN Pink Vita Coating Mask',
      category: 'Mascarillas y Parches',
      skinTypes: ['Grasa', 'Mixta', 'Seca', 'Sensible'],
      price: 3,
      line: 'pdrn',
      visualType: 'mask',
      techNote: 'Mascarilla de Tela · PDRN + Colágeno',
      summary: 'Mascarilla de tela rosa hidratante con PDRN, colágeno y niacinamida para suavizar poros y lograr piel jugosa al instante.',
      benefits: [
        'Aporta elasticidad inmediata y suaviza la textura irregular.',
        'Minimiza visualmente poros y aporta frescura previa al maquillaje.',
        'Formato individual práctico y económico.',
      ],
      usage: 'Coloca sobre el rostro limpio 15–20 minutos, retira y masajea la esencia restante.',
      asset: '/assets-medicube/med-12-pdrn-pink-vita-coating-mask.png',
    },
    {
      id: 'med-13',
      brand: 'Medicube',
      name: 'Medicube Kojic Acid Turmeric Vita Capsule Cream',
      category: 'Cremas y Bálsamos',
      skinTypes: ['Grasa', 'Mixta', 'Seca'],
      price: 35,
      line: 'kojic',
      visualType: 'jar',
      techNote: 'Gel Naranja + Cápsulas Amarillas · Antimanchas',
      summary: 'Crema iluminadora de doble textura con gel naranja y cápsulas vitamínicas de ácido kójico y cúrcuma para tono uniforme.',
      benefits: [
        'Enfocada en difuminar manchas oscuras, decoloración y falta de luminosidad.',
        'Equilibrada con ácido hialurónico para hidratación confortable.',
        'Deja un acabado equilibrado y radiante tipo glass skin.',
      ],
      usage: 'Mezcla las cápsulas con el gel y aplica uniformemente sobre rostro y cuello como paso sellador.',
      asset: '/assets-medicube/med-13-kojic-acid-turmeric-vita-capsule-cream.png',
    },
    {
      id: 'med-14',
      brand: 'Medicube',
      name: 'Medicube Kojic Acid Turmeric Niacinamide Serum 30ml',
      category: 'Sérums y Esencias',
      skinTypes: ['Grasa', 'Mixta', 'Seca'],
      price: 35,
      line: 'kojic',
      visualType: 'serum',
      techNote: 'Ácido Kójico · Cúrcuma · Niacinamida + Escualano',
      summary: 'Sérum multi-beneficio de tono vibrante con microcápsulas que combaten manchas oscuras, marcas post-acné y opacidad.',
      benefits: [
        'Cúrcuma, ácido kójico y niacinamida para atenuar manchas y marcas post-imperfecciones.',
        'Microcápsulas que liberan escualano y ácido tióctico al aplicar.',
        'Refuerza la barrera cutánea mientras potencia claridad y luminosidad.',
      ],
      usage: 'Aplica 2–3 gotas sobre piel limpia antes de tu crema hidratante; acompaña con SPF durante el día.',
      asset: '/assets-medicube/med-14-kojic-acid-turmeric-niacinamide-serum.png',
    },
    {
      id: 'med-15',
      brand: 'Medicube',
      name: 'Kojic Acid Turmeric Resurfacing Toner',
      category: 'Tónicos y Pads',
      skinTypes: ['Grasa', 'Mixta'],
      price: 14,
      line: 'kojic',
      visualType: 'toner',
      techNote: 'Ácido Glicólico + Kójico · 8 Ácidos Hialurónicos',
      summary: 'Tónico exfoliante ligero que renueva la piel apagada combinando exfoliación suave, iluminación y soporte de barrera.',
      benefits: [
        'Ácido glicólico, kójico, niacinamida y cúrcuma para remover células muertas y marcas.',
        'Pantenol, alantoína, ceramida NP y 8 formas de ácido hialurónico para confort cutáneo.',
        'Absorción rápida sin pesadez en climas cálidos.',
      ],
      usage: 'Aplica con disco de algodón o palmas por la noche 3 a 5 veces por semana; usa protector solar de día.',
      asset: '/assets-medicube/med-15-kojic-acid-turmeric-resurfacing-toner.png',
    },
    {
      id: 'med-16',
      brand: 'Medicube',
      name: 'Kojic Acid Turmeric White Eye Gel Serum 30ml',
      category: 'Sérums y Esencias',
      skinTypes: ['Grasa', 'Mixta', 'Seca'],
      price: 16,
      line: 'kojic',
      visualType: 'tube',
      techNote: 'Ácido Kójico · Vitamina C · Retinol + Péptidos',
      summary: 'Sérum en gel ligero para contorno de ojos que ilumina ojeras oscuras, unifica el tono y suaviza líneas finas.',
      benefits: [
        'Ácido kójico, vitamina C y cúrcuma antioxidante para mirada descansada y luminosa.',
        'Retinol y péptidos que refinan textura y disminuyen líneas de expresión.',
        'Ácido hialurónico, pantenol y alantoína con sensación fresca inmediata.',
      ],
      usage: 'Aplica una pequeña cantidad alrededor del contorno ocular con ligeros toques usando el dedo anular.',
      asset: '/assets-medicube/med-16-kojic-acid-turmeric-white-eye-gel-serum.png',
    },
    {
      id: 'med-17',
      brand: 'Medicube',
      name: 'Medicube Kojic Acid Turmeric Pad (70 pcs)',
      category: 'Tónicos y Pads',
      skinTypes: ['Grasa', 'Mixta'],
      price: 30,
      line: 'kojic',
      visualType: 'pads',
      techNote: '70 Discos · Kójico + Glicólico + Niacinamida',
      summary: '70 discos tonificantes preimpregnados para rostro y cuerpo diseñados para exfoliar suavemente y tratar manchas oscuras.',
      benefits: [
        'Ácidos kójico y glicólico que renuevan células muertas y marcas post-imperfecciones.',
        'Cúrcuma iluminadora y niacinamida que ayuda a reducir poros dilatados.',
        'Prácticos para uso tanto en rostro como en zonas pigmentadas del cuerpo.',
      ],
      usage: 'Desliza un disco suavemente sobre piel limpia tras lavar el rostro o cuerpo; no requiere enjuague.',
      asset: '/assets-medicube/med-17-kojic-acid-turmeric-pad-70pcs.png',
    },
    {
      id: 'med-18',
      brand: 'Medicube',
      name: 'Medicube Kojic Acid Turmeric Vita Jelly Mist Serum 100ml',
      category: 'Sérums y Esencias',
      skinTypes: ['Grasa', 'Mixta', 'Seca'],
      price: 25,
      line: 'kojic',
      visualType: 'mist',
      techNote: '76.9% Gelatina Vitamínica · Bruma + Sérum 2 en 1',
      summary: 'Bruma y sérum iluminador 2 en 1 de 100ml con cúrcuma, vitamina C, pantenol y escualano para frescura y brillo natural.',
      benefits: [
        'Fórmula 76.9% Vitamin Jelly que se convierte en bruma fina de rápida absorción.',
        'Ideal antes del maquillaje o para refrescar e iluminar durante el día.',
        'Pantenol, escualano y alantoína para una piel suave y calmada.',
      ],
      usage: 'Agita y rocía a 10–20 cm como bruma, o más cerca como sérum intensivo.',
      asset: '/assets-medicube/med-18-kojic-acid-turmeric-vita-jelly-mist.png',
    },
    {
      id: 'med-19',
      brand: 'Medicube',
      name: 'Medicube Kit de Viaje Listo para el Verano',
      category: 'Dispositivos y Kits',
      skinTypes: ['Grasa', 'Mixta', 'Sensible'],
      price: 20,
      line: 'collagen',
      visualType: 'kit',
      techNote: 'Aerosol HOCl + Crema Alivio + SPF 50',
      summary: 'Trío refrescante y calmante en tamaño viaje con spray de ácido hipocloroso (HOCl), crema calmante y protector solar SPF 50.',
      benefits: [
        'Aerosol HOCl purificante y calmante para piel irritada por calor o sol.',
        'Crema de alivio ligero que restaura confort instantáneo.',
        'Protector solar SPF 50 listo para llevar en cartera o viaje.',
      ],
      usage: 'Rocía HOCl para calmar, aplica crema de alivio y sella con protector solar SPF 50 cada 2–3 horas.',
      asset: '/assets-medicube/med-19-summer-ready-travel-kit.png',
    },
    {
      id: 'med-20',
      brand: 'Medicube',
      name: 'Medicube PDRN Pink Collagen Jelly Eye Mask',
      category: 'Mascarillas y Parches',
      skinTypes: ['Mixta', 'Seca', 'Sensible'],
      price: 2,
      line: 'pdrn',
      visualType: 'eyepatch',
      techNote: 'Parches Hidrogel Rosa · PDRN + Cafeína + NAD',
      summary: 'Parches flexibles de hidrogel rosa envueltos individualmente que hidratan y descongestionan la mirada al instante.',
      benefits: [
        'Colágeno, PDRN, betaglucano, ácido hialurónico, cafeína y NAD.',
        'Reduce visualmente líneas de deshidratación y aspecto cansado.',
        'Perfecto como preparación exprés previa al maquillaje o viajes.',
      ],
      usage: 'Aplica en ojeras o líneas de expresión por 15–20 minutos antes de tu corrector.',
      asset: '/assets-medicube/med-20-pdrn-pink-collagen-jelly-eye-mask.png',
    },
    {
      id: 'med-21',
      brand: 'Medicube',
      name: 'Medicube PDRN Pink Collagen Toning Gel Toner Pad',
      category: 'Tónicos y Pads',
      skinTypes: ['Grasa', 'Mixta', 'Seca', 'Sensible'],
      price: 30,
      line: 'pdrn',
      visualType: 'pads',
      techNote: 'Híbrido Tónico + Esencia + Mascarilla Gel',
      summary: 'Discos tonificantes rosados 3 en 1 con PDRN y colágeno para aportar efecto glass skin inmediato, calmar y rejuvenecer.',
      benefits: [
        'Combina tónico, esencia y mascarilla focalizada en gel en un solo disco.',
        'Fortalece la barrera, trata manchas y revitaliza pieles cansadas.',
        'Dosis diaria de luminosidad coreana lista en segundos.',
      ],
      usage: 'Desliza por el rostro como tónico o deja reposar 5–10 minutos en mejillas como mini-mascarilla.',
      asset: '/assets-medicube/med-21-pdrn-pink-collagen-toning-gel-pad.png',
    },
    {
      id: 'med-22',
      brand: 'Medicube',
      name: 'Medicube Collagen Jelly Cream',
      category: 'Cremas y Bálsamos',
      skinTypes: ['Mixta', 'Seca', 'Sensible'],
      price: 18,
      line: 'collagen',
      visualType: 'jar',
      techNote: 'Gel Translúcido · Colágeno Liofilizado + Escualano',
      summary: 'Crema en gel translúcida enriquecida con colágeno hidrolizado liofilizado, niacinamida y elastina para firmeza y brillo pulido.',
      benefits: [
        'Mejora los contornos faciales, firmeza y elasticidad cutánea.',
        'Niacinamida para un tono uniforme y luminoso.',
        'Escualano y elastina hidrolizada que retienen la humedad sin sensación grasa.',
      ],
      usage: 'Aplica una cantidad generosa mañana y noche como último paso hidratante.',
      asset: '/assets-medicube/med-22-collagen-jelly-cream.png',
    },
    {
      id: 'med-23',
      brand: 'Medicube',
      name: 'Medicube Collagen Night Wrapping Mask',
      category: 'Mascarillas y Parches',
      skinTypes: ['Mixta', 'Seca', 'Sensible'],
      price: 12,
      line: 'collagen',
      visualType: 'tube',
      techNote: 'Mascarilla Nocturna Peel-Off · Colágeno + Ceramidas',
      summary: 'Favorita antiedad nocturna que forma una segunda piel de colágeno, niacinamida y ceramidas para despertar elástica y luminosa.',
      benefits: [
        'Se adhiere suavemente sellando tu rutina nocturna sin manchar la almohada.',
        'Extracto de colágeno, niacinamida y ceramidas de acción reparadora nocturna.',
        'Piel visiblemente más firme, hidratada y radiante al despertar.',
      ],
      usage: 'Aplica una capa uniforme al final de tu rutina nocturna, deja secar 15 min y retira suavemente por la mañana.',
      asset: '/assets-medicube/med-23-collagen-night-wrapping-mask.png',
    },
    {
      id: 'med-24',
      brand: 'Medicube',
      name: 'Medicube Hyaluronic Ceramide Jelly Cream',
      category: 'Cremas y Bálsamos',
      skinTypes: ['Mixta', 'Seca', 'Sensible'],
      price: 20,
      line: 'collagen',
      visualType: 'jar',
      techNote: 'Ácido Hialurónico + Ceramidas · Textura Jelly',
      summary: 'Crema hidratante en textura jelly fresca diseñada para pieles apagadas o tirantes que necesitan confort y barrera fuerte.',
      benefits: [
        'Combina hidratación profunda de ácido hialurónico con reparación de ceramidas.',
        'Alivia la sensación de tirantez devolviendo flexibilidad.',
        'Textura fresca de acabado ligero ideal como último paso de rutina.',
      ],
      usage: 'Aplica suavemente sobre rostro y cuello mañana y noche para sellar la hidratación.',
      asset: '/assets-medicube/med-24-hyaluronic-ceramide-jelly-cream.png',
    },
  ];

  // =========================================================================
  // RESTO DE MARCAS DEL CATÁLOGO OFICIAL (35 PRODUCTOS DEL PDF)
  // Anua, Purito Seoul, Arencia, Dr. Melaxin, Dr. Althea, Mixsoon, SKIN1004, Living / Dermacells
  // =========================================================================
  const EXTRA_BRAND_PRODUCTS = [
    // --- ANUA (2) ---
    {
      id: 'anua-1',
      brand: 'Anua',
      name: 'Anua Azelaic 10 Hyaluron Redness Soothing Serum 30ml',
      category: 'Sérums y Esencias',
      skinTypes: ['Grasa', 'Mixta', 'Sensible'],
      price: 35,
      line: 'pdrn',
      visualType: 'serum',
      techNote: '10% Ácido Azelaico · Ácido Hialurónico · Cica',
      summary: 'Sérum calmante de alta eficacia formulado con 10% de ácido azelaico y ácido hialurónico para reducir rojeces, calmar brotes activos y unificar el tono sin irritar.',
      benefits: [
        'Reduce visiblemente las rojeces e inflamación asociadas a sensibilidad, acné o rosácea.',
        'Ayuda a difuminar manchas post-imperfecciones y mejora la textura irregular.',
        'Hidrata profundamente gracias a su complejo de ácido hialurónico y centella asiática.',
      ],
      usage: 'Aplica 2 a 3 gotas sobre el rostro limpio después del tónico, dando suaves toques hasta su absorción. Úsalo mañana y noche acompañado de protector solar en el día.',
      asset: '/assets-marcas/anua-01-azelaic-10-serum.jpg',
    },
    {
      id: 'anua-2',
      brand: 'Anua',
      name: 'Anua Azelaic Acid 3+ Cica Skin Soothing Moisturizer',
      category: 'Cremas y Bálsamos',
      skinTypes: ['Grasa', 'Mixta', 'Seca', 'Sensible'],
      price: 34,
      line: 'pdrn',
      visualType: 'toner',
      techNote: '3% Ácido Azelaico · Complejo Centella Asiática',
      summary: 'Crema hidratante ligera y equilibrante con ácido azelaico al 3% y centella asiática que refuerza la barrera cutánea mientras controla el brillo y calma la piel reactiva.',
      benefits: [
        'Calma al instante la piel irritada o sensibilizada.',
        'Equilibra la producción de sebo sin obstruir los poros.',
        'Mantiene la hidratación diaria con acabado fresco y no comedogénico.',
      ],
      usage: 'Aplica una cantidad uniforme como último paso hidratante de tu rutina de día y noche.',
      asset: '/assets-marcas/anua-02-azelaic-3-moisturizer.jpg',
    },
    // --- PURITO SEOUL (2) ---
    {
      id: 'purito-1',
      brand: 'Purito Seoul',
      name: 'Purito Seoul Mighty Bamboo Panthenol Cream',
      category: 'Cremas y Bálsamos',
      skinTypes: ['Mixta', 'Seca', 'Sensible'],
      price: 30,
      line: 'collagen',
      visualType: 'tube',
      techNote: 'Bambú de Damyang · 10% Pantenol (Vit. B5)',
      summary: 'Crema reparadora formulada con extracto de bambú de Damyang y 10% de pantenol que restaura intensamente la barrera protectora de la piel deshidratada o debilitada.',
      benefits: [
        'Fortalece la barrera cutánea frente a agresores externos y climas húmedos.',
        'Retiene la humedad por horas dejando un acabado jugoso y saludable.',
        'Calma la tirantez y aporta suavidad inmediata.',
      ],
      usage: 'Extiende una cantidad adecuada sobre rostro y cuello después del sérum y masajea suavemente.',
      asset: '/assets-marcas/purito-01-mighty-bamboo-cream.jpg',
    },
    {
      id: 'purito-2',
      brand: 'Purito Seoul',
      name: 'Purito Seoul Oat-In Calming Gel Cream',
      category: 'Cremas y Bálsamos',
      skinTypes: ['Grasa', 'Mixta', 'Sensible'],
      price: 28,
      line: 'kojic',
      visualType: 'tube',
      techNote: '77% Agua de Avena · Escualano · Pantenol',
      summary: 'Gel crema ultraligero compuesto en un 77% por agua de semilla de avena, escualano y pantenol para refrescar, hidratar y calmar pieles grasas o sensibles sin sensación pesada.',
      benefits: [
        'Hidratación refrescante de rápida absorción ideal para climas cálidos.',
        'Alivia rojeces e irritaciones gracias a la avena calmante.',
        'No deja residuos grasos ni obstruye poros.',
      ],
      usage: 'Aplica mañana y noche sobre la piel limpia tras aplicar tónico y sérum.',
      asset: null, // Imagen del PDF con resolución 225x225 (baja calidad); se muestra contenedor editorial limpio
      pendingPhotoNote: 'Imagen HD pendiente de reemplazar',
    },
    // --- ARENCIA (4) ---
    {
      id: 'arencia-1',
      brand: 'Arencia',
      name: 'Arencia Fresh Green Rice Mochi Cleanser',
      category: 'Limpiadores',
      skinTypes: ['Grasa', 'Mixta', 'Seca', 'Sensible'],
      price: 32,
      line: 'collagen',
      visualType: 'jar',
      techNote: 'Textura Mochi · Arroz · Té Verde · Almendra',
      summary: 'Limpiador facial artesanal con textura elástica tipo mochi elaborado con extracto de arroz, té verde y polvo de almendras que limpia profundamente y exfolia suavemente en un paso.',
      benefits: [
        'Elimina impurezas, puntos negros y restos de maquillaje sin resecar.',
        'Aporta luminosidad inmediata y mejora la textura de los poros.',
        'Funciona como limpiador diario y mascarilla purificante rápida.',
      ],
      usage: 'Toma una pequeña cantidad, emulsiona con agua hasta formar espuma cremosa, masajea el rostro y enjuaga con agua tibia.',
      asset: '/assets-marcas/arencia-01-fresh-green-rice-cleanser.jpg',
    },
    {
      id: 'arencia-2',
      brand: 'Arencia',
      name: 'Arencia Pore Melt Mochi Cleansing Oil',
      category: 'Limpiadores',
      skinTypes: ['Grasa', 'Mixta', 'Seca', 'Sensible'],
      price: 30,
      line: 'collagen',
      visualType: 'cleanser',
      techNote: 'Aceite Desmaquillante · Cica + Vit. E + Arroz',
      summary: 'Aceite limpiador ligero que disuelve al instante maquillaje resistente al agua, protector solar y exceso de sebo acumulado en los poros.',
      benefits: [
        'Limpieza profunda de poros sin dejar película grasosa.',
        'Emulsiona fácilmente al contacto con el agua.',
        'Mantiene la piel suave y equilibrada.',
      ],
      usage: 'Masajea sobre el rostro seco durante 30 segundos, añade agua tibia para emulsionar y aclara por completo antes de tu limpiador acuoso.',
      asset: '/assets-marcas/arencia-02-pore-melt-cleansing-oil.jpg',
    },
    {
      id: 'arencia-3',
      brand: 'Arencia',
      name: 'Arencia Eraser Soothing Cream',
      category: 'Cremas y Bálsamos',
      skinTypes: ['Mixta', 'Seca', 'Sensible'],
      price: 28,
      line: 'collagen',
      visualType: 'tube',
      techNote: 'Centella Asiática + Ceramidas · Calmante',
      summary: 'Crema facial calmante y reparadora enriquecida con centella asiática y ceramidas para aliviar la piel estresada y proteger su barrera natural.',
      benefits: [
        'Reduce la sensibilidad y refuerza la hidratación profunda.',
        'Suaviza la textura áspera de la piel.',
      ],
      usage: 'Aplica de manera uniforme sobre rostro y cuello mañana y noche.',
      asset: '/assets-marcas/arencia-03-eraser-soothing-cream.jpg',
    },
    {
      id: 'arencia-4',
      brand: 'Arencia',
      name: 'Arencia Booster Shots (Amarillo Iluminador / Verde Poros / Ácido Glicólico)',
      category: 'Sérums y Esencias',
      skinTypes: ['Grasa', 'Mixta', 'Seca'],
      price: 28,
      line: 'kojic',
      visualType: 'tube',
      techNote: 'Concentrados Intensivos · Manchas / Poros / Renovación',
      summary: 'Concentrados intensivos en formato tubo diseñados para potenciar tu rutina diaria: versión amarilla iluminadora con vitaminas, verde purificante de poros o renovadora con ácido glicólico.',
      benefits: [
        'Acción focalizada en manchas, poros dilatados o textura irregular.',
        'Textura concentrada de rápida absorción.',
      ],
      usage: 'Aplica una pequeña cantidad sobre las zonas a tratar o en todo el rostro antes de la crema hidratante.',
      asset: '/assets-marcas/arencia-04-booster-shots.jpg',
    },
    // --- DR. MELAXIN & DR. ALTHEA (3) ---
    {
      id: 'melaxin-1',
      brand: 'Dr. Melaxin',
      name: 'Dr. Melaxin Retinal Shot Tightening Booster',
      category: 'Sérums y Esencias',
      skinTypes: ['Mixta', 'Seca'],
      price: 28,
      line: 'kojic',
      visualType: 'tube',
      techNote: 'Retinal Encapsulado · Péptidos · Efecto Tensor',
      summary: 'Tratamiento tensor intensivo con retinal encapsulado y péptidos diseñado para mejorar la firmeza, minimizar poros dilatados y suavizar líneas de expresión.',
      benefits: [
        'Estimula la renovación celular nocturna con alta tolerancia.',
        'Mejora la elasticidad y firmeza del óvalo facial.',
      ],
      usage: 'Aplica por la noche sobre la piel limpia y seca, seguido de crema hidratante. Usa protector solar al día siguiente.',
      asset: '/assets-marcas/melaxin-01-retinal-shot-booster.png',
    },
    {
      id: 'althea-1',
      brand: 'Dr. Althea',
      name: 'Dr. Althea 345 Relief Cream',
      category: 'Cremas y Bálsamos',
      skinTypes: ['Grasa', 'Mixta', 'Seca', 'Sensible'],
      price: 42,
      line: 'collagen',
      visualType: 'tube',
      techNote: 'Niacinamida · Pantenol · Ceramidas · Resveratrol',
      summary: 'Crema regeneradora viral formulada con niacinamida, pantenol, centella asiática, ceramidas y resveratrol para calmar brotes, reparar marcas post-acné y fortalecer la barrera cutánea.',
      benefits: [
        'Repara la piel irritada y acelera la recuperación tras brotes.',
        'Hidratación equilibrada con acabado sedoso y ligero.',
      ],
      usage: 'Aplica una capa uniforme como paso final de hidratación en la mañana y noche.',
      asset: '/assets-marcas/althea-01-345-relief-cream.png',
    },
    {
      id: 'melaxin-2',
      brand: 'Dr. Melaxin',
      name: 'Dr. Melaxin Peel Shot Exfoliating Kojic Acid Turmeric Spray',
      category: 'Tónicos y Pads',
      skinTypes: ['Grasa', 'Mixta', 'Seca'],
      price: 48,
      line: 'kojic',
      visualType: 'mist',
      techNote: 'Ácido Kójico · Cúrcuma · Exfoliante Rostro y Cuerpo',
      summary: 'Spray exfoliante iluminador con ácido kójico y cúrcuma formulado para renovar suavemente la piel opaca, mejorar manchas y suavizar áreas ásperas en rostro y cuerpo.',
      benefits: [
        'Ayuda a unificar el tono y reducir manchas oscuras.',
        'Elimina células muertas mejorando la suavidad al instante.',
      ],
      usage: 'Pulveriza sobre la piel limpia, masajea suavemente y enjuaga con agua tibia; aplica hidratación y protector solar.',
      asset: '/assets-marcas/melaxin-02-peel-shot-kojic-spray.png',
    },
    // --- MIXSOON (6) ---
    {
      id: 'mixsoon-1',
      brand: 'Mixsoon',
      name: 'Mixsoon Bean Essence 50ml',
      category: 'Sérums y Esencias',
      skinTypes: ['Grasa', 'Mixta', 'Seca', 'Sensible'],
      price: 34,
      line: 'kojic',
      visualType: 'serum',
      techNote: 'Soja Fermentada · Cebada · Granada · Pera',
      summary: 'Esencia fermentada estrella de soja, cebada, granada y pera coreana que hidrata profundamente mientras realiza una exfoliación enzimática ultrasuave para controlar sebo y textura.',
      benefits: [
        'Suaviza poros y filamentos sebáceos sin ácidos agresivos.',
        'Aporta hidratación profunda y luminosidad glass skin.',
      ],
      usage: 'Aplica 2 a 3 pulsaciones; puedes masajear en círculos para exfoliar suavemente o dar toques para hidratar.',
      asset: '/assets-marcas/mixsoon-01-bean-essence.png',
    },
    {
      id: 'mixsoon-2',
      brand: 'Mixsoon',
      name: 'Mixsoon Bean Cream 50ml',
      category: 'Cremas y Bálsamos',
      skinTypes: ['Mixta', 'Seca'],
      price: 43,
      line: 'kojic',
      visualType: 'jar',
      techNote: 'Extracto de Soja Fermentada · Nutrición Profunda',
      summary: 'Crema nutritiva con extracto de soja fermentada que sella la hidratación, refuerza la elasticidad y protege la piel contra la resequedad.',
      benefits: [
        'Nutrición duradera sin sensación pesada.',
        'Mejora la suavidad y firmeza cutánea.',
      ],
      usage: 'Aplica como paso hidratante después de tu esencia o sérum.',
      asset: '/assets-marcas/mixsoon-02-bean-cream.png',
    },
    {
      id: 'mixsoon-3',
      brand: 'Mixsoon',
      name: 'Mixsoon Bean Collagen Hydrogel Mask',
      category: 'Mascarillas y Parches',
      skinTypes: ['Grasa', 'Mixta', 'Seca', 'Sensible'],
      price: 24,
      line: 'kojic',
      visualType: 'mask',
      techNote: 'Hidrogel · Soja Fermentada + Colágeno',
      summary: 'Mascarilla de hidrogel enriquecida con extracto de soja fermentada y colágeno para revitalizar, rellenar e iluminar la piel.',
      benefits: [
        'Efecto tensor y glow inmediato.',
        'Hidratación intensiva para pieles cansadas.',
      ],
      usage: 'Coloca sobre el rostro limpio durante 30 a 40 minutos (o hasta que se vuelva translúcida), retira y masajea la esencia restante.',
      asset: '/assets-marcas/mixsoon-03-bean-collagen-mask.png',
    },
    {
      id: 'mixsoon-4',
      brand: 'Mixsoon',
      name: 'Mixsoon Centella Sun Cream SPF50+',
      category: 'Protectores Solares',
      skinTypes: ['Grasa', 'Mixta', 'Seca', 'Sensible'],
      price: 26,
      line: 'collagen',
      visualType: 'tube',
      techNote: 'SPF50+ PA++++ · Centella Calmante · Sin Rastro Blanco',
      summary: 'Protector solar coreano de amplio espectro SPF50+ de textura ligera e invisible con centella asiática que protege contra UVA/UVB mientras calma la piel sensible.',
      benefits: [
        'Alta protección solar sin sensación grasosa ni efecto mimo.',
        'Excelente preparación previa al maquillaje.',
      ],
      usage: 'Aplica generosamente como último paso de tu rutina de día 15 minutos antes de la exposición solar.',
      asset: '/assets-marcas/mixsoon-04-centella-sun-cream.jpg',
    },
    {
      id: 'mixsoon-5',
      brand: 'Mixsoon',
      name: 'Mixsoon Bean Sunscreen SPF50',
      category: 'Protectores Solares',
      skinTypes: ['Grasa', 'Mixta', 'Seca', 'Sensible'],
      price: 26,
      line: 'kojic',
      visualType: 'tube',
      techNote: 'SPF50 Broad Spectrum · Fermentos de Soja · Hidratación',
      summary: 'Protector solar coreano hidratante con extracto de soja fermentada de acabado invisible, ideal para quienes buscan protección solar con nutrición extra.',
      benefits: [
        'Alta protección UVA/UVB sin rastro blanco ni sensación grasosa.',
        'Hidratación suave perfecta antes del maquillaje.',
      ],
      usage: 'Aplica generosamente como último paso de tu rutina de día 15 minutos antes de la exposición solar.',
      asset: '/assets-marcas/mixsoon-05-bean-sunscreen.png',
    },
    {
      id: 'mixsoon-6',
      brand: 'Mixsoon',
      name: 'Mixsoon Bean Cleansing Oil',
      category: 'Limpiadores',
      skinTypes: ['Grasa', 'Mixta', 'Seca', 'Sensible'],
      price: 30,
      line: 'kojic',
      visualType: 'cleanser',
      techNote: 'Aceite Limpiador · Fermentos de Soja · Barrera Intacta',
      summary: 'Aceite desmaquillante suave con fermentos de soja que disuelve maquillaje, protector solar e impurezas manteniendo la barrera lipídica intacta.',
      benefits: [
        'Limpieza profunda sin ardor en los ojos ni resequedad.',
        'Ayuda a mantener los poros limpios.',
      ],
      usage: 'Masajea sobre piel seca, emulsiona con agua y enjuaga.',
      asset: '/assets-marcas/mixsoon-06-bean-cleansing-oil.png',
    },
    // --- SKIN1004 (6) ---
    {
      id: 'skin1004-1',
      brand: 'SKIN1004',
      name: 'SKIN1004 Madagascar Centella Cleansing Duo (Foam + Oil)',
      category: 'Limpiadores',
      skinTypes: ['Grasa', 'Mixta', 'Seca', 'Sensible'],
      price: 46,
      line: 'kojic',
      visualType: 'cleanser',
      techNote: 'Doble Limpieza · Centella Pura de Madagascar · pH Balanceado',
      summary: 'Dúo esencial de doble limpieza coreana con Centella Asiática pura de Madagascar compuesto por el aceite limpiador ligero y la espuma limpiadora suave.',
      benefits: [
        'Elimina maquillaje, protector solar y exceso de grasa en dos pasos equilibrados.',
        'Calma y respeta el pH natural de la piel.',
      ],
      usage: 'Paso 1: aceite limpiador sobre piel seca y enjuagar. Paso 2: espuma limpiadora sobre piel húmeda y aclarar.',
      asset: '/assets-marcas/skin1004-01-centella-cleansing-duo.png',
    },
    {
      id: 'skin1004-2',
      brand: 'SKIN1004',
      name: 'SKIN1004 Madagascar Centella Poremizing Fresh Ampoule 100ml',
      category: 'Sérums y Esencias',
      skinTypes: ['Grasa', 'Mixta'],
      price: 30,
      line: 'pdrn',
      visualType: 'serum',
      techNote: 'Sal Rosa del Himalaya · 9 Péptidos · Control Poros',
      summary: 'Ampolla ligera enriquecida con sal rosa del Himalaya, centella asiática y 9 tipos de péptidos que minimiza la apariencia de los poros dilatados y controla el sebo.',
      benefits: [
        'Refina la textura de los poros y mejora la elasticidad.',
        'Textura acuosa refrescante de absorción inmediata.',
      ],
      usage: 'Aplica 2 a 3 gotas tras el tónico mañana y noche.',
      asset: '/assets-marcas/skin1004-02-poremizing-ampoule.png',
    },
    {
      id: 'skin1004-3',
      brand: 'SKIN1004',
      name: 'SKIN1004 Madagascar Centella Poremizing Light Gel Cream 75ml',
      category: 'Cremas y Bálsamos',
      skinTypes: ['Grasa', 'Mixta'],
      price: 29,
      line: 'pdrn',
      visualType: 'tube',
      techNote: 'Sal Rosa Himalaya · Centella · Niacinamida · Control Brillo',
      summary: 'Gel crema refrescante formulado con sal rosa del Himalaya, centella asiática y niacinamida para hidratar sin aportar grasa y mantener los poros limpios.',
      benefits: [
        'Sensación refrescante inmediata ideal para climas cálidos.',
        'Controla el brillo facial durante el día.',
      ],
      usage: 'Aplica sobre rostro y cuello como paso hidratante.',
      asset: '/assets-marcas/skin1004-03-poremizing-gel-cream.png',
    },
    {
      id: 'skin1004-4',
      brand: 'SKIN1004',
      name: 'SKIN1004 Hyalu-Cica Water-Fit Sun Serum SPF50+',
      category: 'Protectores Solares',
      skinTypes: ['Grasa', 'Mixta', 'Seca', 'Sensible'],
      price: 24,
      line: 'collagen',
      visualType: 'tube',
      techNote: 'SPF50+ PA++++ · Hyalu-Cica · Sérum Solar Hidratante',
      summary: 'Sérum solar hidratante ultraligero con ácido hialurónico y centella asiática de Madagascar que brinda protección SPF50+ PA++++ sin rastro blanco.',
      benefits: [
        'Protección solar de amplio espectro SPF50+ PA++++ adaptada a piel deshidratada o todo tipo.',
        'Textura ultraligera tipo sérum que no deja película blanca pesada.',
      ],
      usage: 'Aplica como paso final de tu rutina matutina y reaplica cada 2 a 3 horas.',
      asset: '/assets-marcas/skin1004-04-hyalu-cica-sun-serum.png',
    },
    {
      id: 'skin1004-5',
      brand: 'SKIN1004',
      name: 'SKIN1004 Tea-Trica Soothing Sun Milk SPF50+',
      category: 'Protectores Solares',
      skinTypes: ['Grasa', 'Mixta', 'Sensible'],
      price: 24,
      line: 'collagen',
      visualType: 'tube',
      techNote: 'SPF50+ PA++++ · Tea-Trica Calmante · Piel con Acné',
      summary: 'Leche solar calmante con complejo Tea-Trica y centella asiática de Madagascar ideal para pieles grasas, mixtas o propensas a brotes.',
      benefits: [
        'Protección SPF50+ PA++++ con acción calmante que no obstruye poros.',
        'Textura ligera y refrescante sin sensación grasosa.',
      ],
      usage: 'Aplica como paso final de tu rutina matutina y reaplica cada 2 a 3 horas.',
      asset: '/assets-marcas/skin1004-05-tea-trica-sun-milk.png',
    },
    {
      id: 'skin1004-6',
      brand: 'SKIN1004',
      name: 'SKIN1004 Madagascar Centella Azelaic Acid 10 / Tea-Trica Ampoule',
      category: 'Sérums y Esencias',
      skinTypes: ['Grasa', 'Mixta', 'Sensible'],
      price: 27,
      line: 'collagen',
      visualType: 'serum',
      techNote: '10% Ácido Azelaico · Pantenol · Centella Asiática',
      summary: 'Ampolla calmante y equilibrante formulada para reducir rojeces, controlar imperfecciones y fortalecer pieles reactivas o propensas a brotes.',
      benefits: [
        'Alivia brotes activos y unifica el tono desigual.',
        'Hidrata sin obstruir poros.',
      ],
      usage: 'Aplica unas gotas sobre el rostro limpio antes de tu crema hidratante.',
      asset: '/assets-marcas/skin1004-06-azelaic-10-ampoule.png',
    },
    // --- LIVING DERMOCOSMÉTICA / DERMACELLS (12) ---
    {
      id: 'living-1',
      brand: 'Living / Dermacells',
      name: 'Living Aloe Vera Revitalis Gel',
      category: 'Cremas y Bálsamos',
      skinTypes: ['Grasa', 'Mixta', 'Seca', 'Sensible'],
      price: 10,
      line: 'kojic',
      visualType: 'tube',
      techNote: 'Aloe Vera + Elastina · Gel Revitalizante Facial',
      summary: 'Gel hidratante y regenerador con aloe vera y elastina diseñado para calmar, refrescar e hidratar todo tipo de piel.',
      benefits: [
        'Calma e hidrata inmediatamente sin sensación pesada.',
        'Aporta elasticidad y frescura diaria apta para todo biotipo.',
      ],
      usage: 'Aplica una capa ligera sobre el rostro limpio mañana y noche.',
      asset: '/assets-marcas/living-01-aloe-vera-revitalis-gel.png',
    },
    {
      id: 'living-2',
      brand: 'Living / Dermacells',
      name: 'Living Bloqueador Solar FPS 50+ Pieles Pigmentadas',
      category: 'Protectores Solares',
      skinTypes: ['Grasa', 'Mixta', 'Seca', 'Sensible'],
      price: 12,
      line: 'collagen',
      visualType: 'tube',
      techNote: '100% Filtros Minerales · 5% Niacinamida · FPS 50+',
      summary: 'Bloqueador solar UVA/UVB FPS 50+ con filtros 100% minerales y 5% de niacinamida que protege eficazmente y ayuda a prevenir manchas en pieles hiperpigmentadas.',
      benefits: [
        'Protección UVA/UVB FPS 50+ con filtros minerales de alta tolerancia.',
        'Enriquecido con 5% de niacinamida para apoyar el control de manchas.',
      ],
      usage: 'Aplica generosamente cada mañana sobre rostro y cuello antes de la exposición solar.',
      asset: '/assets-marcas/living-02-bloqueador-pieles-pigmentadas.png',
    },
    {
      id: 'living-3',
      brand: 'Living / Dermacells',
      name: 'Living Bloqueador Solar UVA/UVB FPS 50+ (Pieles Secas)',
      category: 'Protectores Solares',
      skinTypes: ['Seca'],
      price: 12,
      line: 'kojic',
      visualType: 'tube',
      techNote: 'Pieles Secas · 100% Filtros Minerales · D-Pantenol + Hialurónico',
      summary: 'Fórmula mineral UVA/UVB FPS 50+ con D-pantenol y ácido hialurónico diseñada específicamente para hidratar y proteger pieles secas (no resistente al agua).',
      benefits: [
        'Protección solar mineral FPS 50+ formulada especialmente para piel seca.',
        'Hidrata y protege contra la resequedad gracias al D-pantenol y ácido hialurónico.',
      ],
      usage: 'Aplica generosamente sobre la piel limpia e hidratada 15 minutos antes de exponerte al sol y reaplica cada 2–3 horas.',
      asset: '/assets-marcas/living-03-bloqueador-pieles-secas.png',
    },
    {
      id: 'living-4',
      brand: 'Living / Dermacells',
      name: 'Living Crema Hidratante Despigmentante',
      category: 'Cremas y Bálsamos',
      skinTypes: ['Mixta', 'Seca', 'Sensible'],
      price: 12,
      line: 'collagen',
      visualType: 'tube',
      techNote: 'Colágeno · Elastina · Pepino · Hamamelis · Avena',
      summary: 'Crema hidratante y nutritiva formulada para pieles hiperpigmentadas o fotosensibles con colágeno, elastina, pepino, manzanilla, hamamelis y avena.',
      benefits: [
        'Hidrata y nutre pieles con manchas o fotosensibles.',
        'Suaviza y calma con extractos botánicos de pepino, hamamelis y avena.',
      ],
      usage: 'Aplica sobre rostro y cuello limpios mañana y noche acompañando de protector solar en el día.',
      asset: '/assets-marcas/living-04-crema-despigmentante.png',
    },
    {
      id: 'living-5',
      brand: 'Living / Dermacells',
      name: 'Living Crema Limpiadora Desmaquillante',
      category: 'Limpiadores',
      skinTypes: ['Grasa', 'Mixta', 'Seca', 'Sensible'],
      price: 10,
      line: 'pdrn',
      visualType: 'tube',
      techNote: 'Limpieza Suave · Retira Maquillaje e Impurezas',
      summary: 'Crema limpiadora desmaquillante que retira eficazmente impurezas, grasa y restos de maquillaje dejando la piel suave; apta para todo tipo de piel.',
      benefits: [
        'Limpia profundamente sin resecar ni alterar la suavidad natural.',
        'Apta para todo tipo de piel en rutina diaria.',
      ],
      usage: 'Masajea suavemente sobre el rostro y retira con algodón húmedo o abundante agua tibia.',
      asset: '/assets-marcas/living-05-crema-limpiadora-desmaquillante.png',
    },
    {
      id: 'living-6',
      brand: 'Living / Dermacells',
      name: 'Living Leche Limpiadora Ácido Láctico',
      category: 'Limpiadores',
      skinTypes: ['Seca', 'Mixta', 'Sensible'],
      price: 10,
      line: 'kojic',
      visualType: 'tube',
      techNote: 'Ácido Láctico · Especial Pieles Maduras y Desvitalizadas',
      summary: 'Leche limpiadora suave y renovadora con ácido láctico formulada especialmente para pieles maduras o desvitalizadas.',
      benefits: [
        'Limpia y renueva suavemente aportando luminosidad a pieles desvitalizadas.',
        'Textura cremosa reconfortante que respeta la hidratación.',
      ],
      usage: 'Aplica con suaves masajes circulares sobre rostro y cuello y retira con agua tibia o paño húmedo.',
      asset: '/assets-marcas/living-06-leche-limpiadora-acido-lactico.png',
    },
    {
      id: 'living-7',
      brand: 'Living / Dermacells',
      name: 'Living Crema Hidro-Nutritiva',
      category: 'Cremas y Bálsamos',
      skinTypes: ['Grasa', 'Mixta', 'Seca', 'Sensible'],
      price: 12,
      line: 'pdrn',
      visualType: 'tube',
      techNote: 'Colágeno · Elastina · Manzanilla · Lavanda',
      summary: 'Crema de hidratación diaria con complejo hidratante y nutritivo de colágeno, elastina, extracto de manzanilla y lavanda para todo tipo de piel.',
      benefits: [
        'Nutrición e hidratación equilibrada para el uso diario.',
        'Calma y suaviza con extractos de manzanilla y lavanda.',
      ],
      usage: 'Aplica uniformemente sobre rostro y cuello limpios mañana y noche.',
      asset: '/assets-marcas/living-07-crema-hidro-nutritiva.png',
    },
    {
      id: 'living-8',
      brand: 'Living / Dermacells',
      name: 'Living Tónico Bio Nutriente',
      category: 'Tónicos y Pads',
      skinTypes: ['Seca', 'Mixta'],
      price: 12,
      line: 'collagen',
      visualType: 'toner',
      techNote: 'Loción Tonificante Revitalizante · Pieles Maduras',
      summary: 'Loción tonificante e hidratante revitalizante diseñada especialmente para pieles maduras, desvitalizadas y fotoenvejecidas.',
      benefits: [
        'Tonifica, refresca y revitaliza tras la limpieza facial.',
        'Prepara la piel madura para potenciar la absorción de su crema hidratante.',
      ],
      usage: 'Rocía directamente sobre el rostro limpio o aplica con algodón mañana y noche.',
      asset: '/assets-marcas/living-08-tonico-bio-nutriente.png',
    },
    {
      id: 'living-9',
      brand: 'Living / Dermacells',
      name: 'Dermacells Jabón en Barra Ácido Láctico pH 5.5',
      category: 'Limpiadores',
      skinTypes: ['Grasa', 'Mixta', 'Seca', 'Sensible'],
      price: 12,
      line: 'collagen',
      visualType: 'cleanser',
      techNote: 'pH 5.5 · Glicerina Vegetal + Ácido Láctico · 80g',
      summary: 'Barra limpiadora vegana de glicerina vegetal con ácido láctico pH 5.5 para rostro y cuerpo que limpia suavemente respetando el manto ácido.',
      benefits: [
        'Respeta el pH fisiológico 5.5 ideal incluso para piel sensible.',
        'Sin parabenos, sin perfume y sin colorantes.',
      ],
      usage: 'Humedece la barra, crea espuma suave en tus manos y lava el rostro o cuerpo; enjuaga con agua.',
      asset: '/assets-marcas/dermacells-01-jabon-acido-lactico.png',
    },
    {
      id: 'living-10',
      brand: 'Living / Dermacells',
      name: 'Living Gel Limpiador de Poros',
      category: 'Limpiadores',
      skinTypes: ['Grasa', 'Mixta'],
      price: 12,
      line: 'kojic',
      visualType: 'tube',
      techNote: 'Limpieza Profunda de Poros · Pieles Mixtas y Grasas',
      summary: 'Gel limpiador de limpieza profunda que elimina exceso de grasa, impurezas y restos de maquillaje en pieles mixtas a grasas.',
      benefits: [
        'Descongestiona poros y controla el exceso de grasa superficial.',
        'Deja sensación limpia y fresca sin sensación grasosa.',
      ],
      usage: 'Masajea sobre el rostro húmedo mañana y noche y enjuaga abundantemente con agua.',
      asset: '/assets-marcas/living-09-gel-limpiador-poros.png',
    },
    {
      id: 'living-11',
      brand: 'Living / Dermacells',
      name: 'Living Desmaquillante Bi-Fácil',
      category: 'Limpiadores',
      skinTypes: ['Grasa', 'Mixta', 'Seca', 'Sensible'],
      price: 12,
      line: 'collagen',
      visualType: 'cleanser',
      techNote: 'Fórmula Bifásica · Manzanilla + Aloe Vera · Waterproof',
      summary: 'Desmaquillante bifásico con aceite de manzanilla y extracto de aloe vera que retira maquillaje de larga duración y máscaras waterproof sin irritar.',
      benefits: [
        'Remueve maquillaje resistente al agua suavemente en ojos y rostro.',
        'Apto para todo tipo de pieles sin dejar irritación.',
      ],
      usage: 'Agita bien antes de usar, humedece un pad de algodón y desliza suavemente sobre ojos, labios y rostro.',
      asset: '/assets-marcas/living-10-desmaquillante-bi-facil.png',
    },
    {
      id: 'living-12',
      brand: 'Living / Dermacells',
      name: 'Living Vitamina C, Colágeno y Elastina Spray',
      category: 'Sérums y Esencias',
      skinTypes: ['Grasa', 'Mixta', 'Seca', 'Sensible'],
      price: 13,
      line: 'kojic',
      visualType: 'mist',
      techNote: 'Bruma Antioxidante · Vitamina C + Colágeno + Elastina',
      summary: 'Bruma antioxidante y reafirmante en spray (75ml) con vitamina C, colágeno y elastina que aporta luminosidad, frescura y elasticidad al instante.',
      benefits: [
        'Acción antioxidante iluminadora con vitamina C.',
        'Aporta elasticidad y refresca la piel en cualquier momento del día.',
      ],
      usage: 'Pulveriza a 15–20 cm sobre el rostro limpio antes de tu hidratante o para refrescar durante el día.',
      asset: '/assets-marcas/living-11-vitamina-c-colageno-spray.png',
    },
  ];

  let ALL_PRODUCTS = [...MEDICUBE_PRODUCTS, ...EXTRA_BRAND_PRODUCTS];

  // =========================================================================
  // KITS PARA ALUMNAS (FLUJO A — PRODUCTOS FÍSICOS)
  // =========================================================================
  const STUDENT_KITS = [
    {
      id: 'kit-1',
      badge: 'Ideal Automaquillaje',
      name: 'Kit Básico Preparación de Piel PDRN (Alumnas)',
      price: 52,
      description: 'La base indispensable recomendada por Dalinda Guzmán para preparar cualquier biotipo antes de maquillar y lograr piel blindada.',
      includes: [
        'Medicube PDRN Pink Cica Soothing Toner 250ml',
        'Medicube Collagen Jelly Cream',
        'PDRN Pink Glutathione Capsule Cleansing Foam',
        '2× Medicube PDRN Pink Collagen Jelly Eye Mask',
      ],
    },
    {
      id: 'kit-2',
      badge: 'Envío Gratis Incluido',
      name: 'Kit Glow Antiedad & Glass Skin Medicube',
      price: 78,
      description: 'Rutina completa coreana enfocada en regeneración celular, firmeza y acabado cristalino duradero.',
      includes: [
        'PDRN Pink Peptide Serum 30ml',
        'PDRN Pink Collagen Capsule Cream 55g',
        'PDRN Pink Collagen Gel Mask (Hidrogel)',
      ],
    },
    {
      id: 'kit-3',
      badge: 'Control Manchas & Poros',
      name: 'Kit Iluminador Ácido Kójico & Cúrcuma (Control Manchas)',
      price: 74,
      description: 'Protocolo iluminador intensivo para unificar manchas oscuras, marcas post-imperfecciones y textura irregular.',
      includes: [
        'Medicube Kojic Acid Turmeric Niacinamide Serum 30ml',
        'Medicube Kojic Acid Turmeric Pad (70 pcs)',
        'Kojic Acid Turmeric Resurfacing Toner',
      ],
    },
    {
      id: 'kit-4',
      badge: 'Profesional Pro-Artist',
      name: 'Kit Profesional Pro-Artist + AGE-R Booster Pro',
      price: 195,
      description: 'El set definitivo para maquilladoras y alumnas de certificación que buscan aparatología coreana en cabina o estudio.',
      includes: [
        'Medicube AGE-R Booster Pro Pink Edition (4 Modos)',
        'PDRN Pink Peptide Serum 30ml',
        'PDRN Pink Collagen Glow Jelly Mist Serum',
      ],
    },
  ];

  // =========================================================================
  // CURSOS CANDY BLUSH ACADEMY (FLUJO B — INDEPENDIENTE)
  // =========================================================================
  const COURSES = [
    {
      id: 'course-1',
      title: 'Curso Intensivo de Automaquillaje Perfecto',
      modality: 'Online en Vivo + Acceso Grabado',
      modalityGroup: 'Online',
      duration: '4 clases prácticas · Nivel Inicial / Intermedio',
      totalSeats: 6,
      price: 45,
      featured: true,
      cohorts: [
        'Cohorte 05 Dic · 7:00 PM (VE)',
        'Cohorte 12 Dic · 7:00 PM (VE)',
        'Cohorte 19 Dic · 10:00 AM (VE)',
      ],
      summary: 'Aprende paso a paso a preparar tu piel según biotipo, corregir ojeras y dominar una piel blindada resistente al clima húmedo.',
      modules: [
        'Módulo 1: Diagnóstico de biotipo cutáneo y preparación de piel con pH balanceado.',
        'Módulo 2: Corrección de ojeras, colorimetría y técnica de piel blindada tropical.',
        'Módulo 3: Visagismo, contornos naturales y rubor modulable.',
        'Módulo 4: Transición de look social día a noche sin cuartear el maquillaje.',
      ],
      recommendedKit: 'Kit Básico Preparación de Piel PDRN (Alumnas)',
    },
    {
      id: 'course-2',
      title: 'Masterclass Skincare Coreano y Química Cosmética Básica',
      modality: 'Online en Vivo',
      modalityGroup: 'Online',
      duration: '2 sesiones intensivas · Todo Nivel',
      totalSeats: 8,
      price: 35,
      featured: false,
      cohorts: [
        'Cohorte 08 Dic · 6:30 PM (VE)',
        'Cohorte 15 Dic · 6:30 PM (VE)',
        'Cohorte 22 Dic · 6:30 PM (VE)',
      ],
      summary: 'Aprende a leer etiquetas INCI, combinar activos como PDRN, ácido kójico, niacinamida y retinol sin irritar tu barrera.',
      modules: [
        'Módulo 1: Lectura profesional de etiquetas INCI y balance de pH cutáneo.',
        'Módulo 2: Combinación segura de activos K-Beauty y armado de rutinas AM/PM por tipo de piel.',
      ],
      recommendedKit: 'Kit Glow Antiedad & Glass Skin Medicube',
    },
    {
      id: 'course-3',
      title: 'Certificación Inicial en Maquillaje Social y Piel Luminosa',
      modality: 'Presencial (Lechería)',
      modalityGroup: 'Presencial',
      duration: '3 jornadas intensivas · Nivel Profesional',
      totalSeats: 5,
      price: 120,
      featured: true,
      cohorts: [
        'Edición Lechería: 11–13 Dic (9:00 AM)',
        'Edición Lechería: 18–20 Dic (9:00 AM)',
        'Edición Lechería: 08–10 Ene (9:00 AM)',
      ],
      summary: 'Formación presencial con prácticas supervisadas por Dalinda Guzmán en piel latina luminosa, difuminado e higiene de maletín.',
      modules: [
        'Jornada 1: Colorimetría aplicada a subtonos latinos e higiene profesional.',
        'Jornada 2: Piel luminosa de alta duración y técnicas de difuminado de ojos.',
        'Jornada 3: Práctica con modelo real, fotografía de portafolio y certificación.',
      ],
      recommendedKit: 'Kit Profesional Pro-Artist + AGE-R Booster Pro',
    },
    {
      id: 'course-4',
      title: 'Taller Piel Blindada y Glass Skin para Clima Tropical',
      modality: 'Presencial (Lechería)',
      modalityGroup: 'Presencial',
      duration: '1 jornada intensiva (5 horas) · Todo Nivel',
      totalSeats: 6,
      price: 55,
      featured: false,
      cohorts: [
        'Sábado 06 Dic · 2:00 PM (Lechería)',
        'Sábado 13 Dic · 2:00 PM (Lechería)',
        'Sábado 20 Dic · 2:00 PM (Lechería)',
      ],
      summary: 'Taller práctico presencial para lograr el efecto glass skin coreano de Medicube manteniendo fijación en climas húmedos.',
      modules: [
        'Bloque 1: Capas hidratantes ligeras (tónico, sérum PDRN y sellado jelly).',
        'Bloque 2: Fijación inteligente de base y rubor resistente al calor.',
      ],
      recommendedKit: 'Kit Iluminador Ácido Kójico & Cúrcuma (Control Manchas)',
    },
  ];

  // =========================================================================
  // ESTADO GLOBAL
  // =========================================================================
  const state = {
    currentView: 'inicio',
    homeTab: 'destacados',
    selectedCollection: 'destacados',
    shopCatalogExpanded: false,
    searchQuery: '',
    selectedBrand: 'Todas',
    selectedCategory: 'Todas',
    selectedSkin: 'Todos',
    courseFilter: 'Todos',
    selectedCity: 'Lechería / Puerto La Cruz',
    shippingSimAmount: 55,
    deliveryMode: 'Envío Nacional / Delivery',
    couponCode: null,
    coPaymentMethod: 'Pago Móvil',
    cePaymentMethod: 'Pago Móvil',
    cart: [], // EXCLUSIVO Flujo A (productos físicos & kits)
    serverBookedSeats: {},
    featuredProduct: { product_id: 'med-1', units_ordered: 0, is_default: true },
    activeProductDetailId: null,
    activeCourseEnrollId: null,
    bcvRate: FALLBACK_BCV_RATE,
    bcvMode: 'fallback', // 'auto' | 'cache' | 'fallback'
    bcvUpdatedAt: null,
  };

  // =========================================================================
  // HELPERS
  // =========================================================================
  function formatUSD(n) {
    return `$${Number(n).toFixed(2)} USD`;
  }

  function getActiveBcvRate() {
    const r = Number(state.bcvRate);
    return Number.isFinite(r) && r > 10 ? r : FALLBACK_BCV_RATE;
  }

  function formatBs(usd) {
    const bs = Number(usd) * getActiveBcvRate();
    return `Bs. ${bs.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  function formatBcvRateDisplay() {
    return getActiveBcvRate().toLocaleString('es-VE', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  function getBcvModeLabel() {
    if (state.bcvMode === 'auto') return 'Automática';
    if (state.bcvMode === 'cache') return 'Respaldo (caché)';
    return 'Respaldo';
  }

  function loadCachedBcvRate() {
    try {
      const raw = localStorage.getItem(BCV_CACHE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      const r = Number(parsed?.rate);
      if (Number.isFinite(r) && r > 10 && r < 1000000) {
        state.bcvRate = r;
        state.bcvMode = 'cache';
        state.bcvUpdatedAt = parsed.updatedAt || null;
      }
    } catch (_) {
      // Mantener respaldo 930
    }
  }

  function saveCachedBcvRate(rate, updatedAt) {
    try {
      localStorage.setItem(
        BCV_CACHE_KEY,
        JSON.stringify({ rate: Number(rate), updatedAt: updatedAt || null, savedAt: Date.now() })
      );
    } catch (_) {
      // Ignorar si almacenamiento no está disponible
    }
  }

  function updateBcvRateBadges() {
    const rateTxt = formatBcvRateDisplay();
    const modeTxt = getBcvModeLabel();
    const shopBadge = document.getElementById('bcvRateBadge');
    if (shopBadge) {
      shopBadge.textContent = `Tasa BCV: Bs. ${rateTxt} · ${modeTxt}`;
    }
    const heroChip = document.getElementById('heroBcvRateChip');
    if (heroChip) {
      heroChip.textContent = `✓ Tasa BCV: Bs. ${rateTxt} · ${modeTxt}`;
    }
    const summaryLabel = document.getElementById('summaryBsLabel');
    if (summaryLabel) {
      summaryLabel.textContent = `Referencia BCV (Bs. ${rateTxt} · ${modeTxt})`;
    }
  }

  function refreshAllBsDisplays() {
    updateBcvRateBadges();
    renderHomePreviews();
    renderShopCatalog();
    renderKits();
    renderCartUI();
    const pdModal = document.getElementById('productDetailModal');
    if (pdModal && !pdModal.hidden && state.activeProductDetailId) {
      const p = ALL_PRODUCTS.find((x) => x.id === state.activeProductDetailId);
      if (p) {
        const pdBs = document.getElementById('pdBs');
        if (pdBs) pdBs.textContent = `Referencia BCV: ${formatBs(p.price)} (${formatBcvRateDisplay()} Bs/$)`;
      }
    }
    const coModal = document.getElementById('checkoutModal');
    if (coModal && !coModal.hidden) {
      updateCheckoutTotalsUI();
    }
    const ceModal = document.getElementById('courseEnrollModal');
    if (ceModal && !ceModal.hidden && state.activeCourseEnrollId) {
      const c = COURSES.find((x) => x.id === state.activeCourseEnrollId);
      if (c) {
        const ceBs = document.getElementById('ceFinalBs');
        if (ceBs) ceBs.textContent = `Ref. BCV: ${formatBs(c.price)} (${formatBcvRateDisplay()} Bs/$)`;
        const ceInst = document.getElementById('cePaymentInstructions');
        if (ceInst) ceInst.innerHTML = getPaymentInstructionsHTML(state.cePaymentMethod, c.price);
      }
    }
  }

  async function fetchJsonWithTimeout(url, timeoutMs = 4500) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
    try {
      const res = await fetch(url, ctrl ? { signal: ctrl.signal } : undefined);
      if (!res.ok) return null;
      return await res.json();
    } catch (_) {
      return null;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function syncBcvRateFromApi() {
    // 1) Intentar endpoint del servidor propio (/api/exchange-rate, sin CORS en local y Vercel)
    const serverData = await fetchJsonWithTimeout('/api/exchange-rate', 4500);
    if (serverData && serverData.ok) {
      const r = Number(serverData.rate);
      if (Number.isFinite(r) && r > 10 && r < 1000000 && serverData.source === 'api') {
        state.bcvRate = r;
        state.bcvMode = 'auto';
        state.bcvUpdatedAt = serverData.updated_at || null;
        saveCachedBcvRate(r, state.bcvUpdatedAt);
        refreshAllBsDisplays();
        return;
      }
    }

    // 2) Respaldo directo a ve.dolarapi.com (JSON público oficial BCV con CORS habilitado)
    const directData = await fetchJsonWithTimeout(BCV_DIRECT_API_URL, 4500);
    if (directData) {
      const r = Number(directData.promedio || directData.venta || directData.compra);
      if (Number.isFinite(r) && r > 10 && r < 1000000) {
        state.bcvRate = Math.round(r * 10000) / 10000;
        state.bcvMode = 'auto';
        state.bcvUpdatedAt = directData.fechaActualizacion || null;
        saveCachedBcvRate(state.bcvRate, state.bcvUpdatedAt);
        refreshAllBsDisplays();
        return;
      }
    }

    // 3) Si ambas consultas fallan o no hay red, se conserva caché válido o respaldo 930 Bs
    updateBcvRateBadges();
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function loadPersistedState() {
    try {
      const saved = localStorage.getItem('candyblush_romas_v3');
      if (!saved) return;
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed.cart)) {
        // Garantizar que solo haya productos/kits válidos en Flujo A
        const validIds = new Set([...ALL_PRODUCTS.map((p) => p.id), ...STUDENT_KITS.map((k) => k.id)]);
        state.cart = parsed.cart.filter((i) => validIds.has(i.id));
      }
      if (parsed.selectedCity && SHIPPING_CITIES[parsed.selectedCity]) state.selectedCity = parsed.selectedCity;
      if (parsed.couponCode === VIP_COUPON_CODE) state.couponCode = VIP_COUPON_CODE;
    } catch (_) {
      // Ignorar
    }
  }

  function saveState() {
    try {
      localStorage.setItem(
        'candyblush_romas_v3',
        JSON.stringify({
          cart: state.cart,
          selectedCity: state.selectedCity,
          couponCode: state.couponCode,
        })
      );
    } catch (_) {
      // Ignorar
    }
  }

  function showToast(msg) {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s ease';
      setTimeout(() => el.remove(), 260);
    }, 2800);
  }

  async function syncFeaturedFromServer() {
    try {
      const res = await fetch('/api/featured');
      if (!res.ok) return;
      const data = await res.json();
      if (data.ok && data.featured) {
        state.featuredProduct = data.featured;
        renderHeroFeaturedProduct();
      }
    } catch (_) {
      renderHeroFeaturedProduct();
    }
  }

  function renderHeroFeaturedProduct() {
    const feat = state.featuredProduct || { product_id: 'med-1', units_ordered: 0, is_default: true };
    const product = MEDICUBE_PRODUCTS.find((p) => p.id === feat.product_id) || MEDICUBE_PRODUCTS[0];
    if (!product) return;

    const photo = document.getElementById('heroStarPhoto');
    const stamp = document.getElementById('heroShowcaseStamp');
    const phTag = document.getElementById('heroShowcasePhTag');
    const capTitle = document.getElementById('heroShowcaseCaptionTitle');
    const capSub = document.getElementById('heroShowcaseCaptionSub');
    const score = document.getElementById('heroDemandScore');
    const label = document.getElementById('heroDemandLabel');

    const badge = document.getElementById('heroProductBadge');
    const price = document.getElementById('heroProductPrice');
    const title = document.getElementById('heroProductTitle');
    const desc = document.getElementById('heroProductDesc');
    const detailBtn = document.getElementById('heroProductDetailBtn');
    const addBtn = document.getElementById('heroProductAddBtn');

    if (photo) {
      photo.src = product.asset;
      photo.alt = `Frasco de ${product.name} de ${product.brand} disponible en Roma's Beauty Venezuela`;
    }
    if (stamp) {
      stamp.textContent = feat.units_ordered > 0
        ? `★ #1 EN DEMANDA · ${feat.units_ordered} ${feat.units_ordered === 1 ? 'UD. PEDIDA' : 'UDS. PEDIDAS'}`
        : '★ FAVORITO MEDICUBE · 2026';
    }
    if (phTag) phTag.textContent = product.techNote.split('·')[0].trim() + ' · INCI APPROVED';
    if (capTitle) capTitle.textContent = product.name;
    if (capSub) capSub.textContent = `Roma's Beauty · ${product.category}`;
    if (score) score.textContent = feat.units_ordered > 0 ? `#1` : '★';
    if (label) {
      label.innerHTML = feat.units_ordered > 0
        ? (feat.units_ordered === 1
            ? '1 unidad<br/>solicitada'
            : `${feat.units_ordered} unidades<br/>solicitadas`)
        : 'Producto<br/>Estrella';
    }

    if (badge) badge.textContent = `${product.brand} · ${product.category}`;
    if (price) price.innerHTML = `$${product.price} <small>USD</small>`;
    if (title) title.textContent = product.name;
    if (desc) desc.textContent = product.summary;
    if (detailBtn) detailBtn.dataset.openProduct = product.id;
    if (addBtn) addBtn.dataset.addProduct = product.id;
  }

  async function syncSeatsFromServer() {
    try {
      const res = await fetch('/api/seats');
      if (!res.ok) return;
      const data = await res.json();
      if (data.ok && data.seats) {
        Object.keys(data.seats).forEach((cid) => {
          state.serverBookedSeats[cid] = Number(data.seats[cid].booked || 0);
        });
        renderCourses();
        renderHomePreviews();
      }
    } catch (_) {
      // Continuar con valores locales
    }
  }

  // =========================================================================
  // ROUTER DE VISTAS SEPARADAS (6 PÁGINAS DEDICADAS)
  // =========================================================================
  function navigateTo(viewName, updateHash = true) {
    const target = VALID_VIEWS.includes(viewName) ? viewName : 'inicio';
    state.currentView = target;

    document.querySelectorAll('.page-view').forEach((sec) => {
      const active = sec.dataset.view === target;
      sec.hidden = !active;
      sec.classList.toggle('is-active', active);
    });

    document.querySelectorAll('[data-route]').forEach((link) => {
      if (link.classList.contains('nav-link') || link.classList.contains('mobile-nav-link')) {
        link.classList.toggle('is-active', link.dataset.route === target);
      }
    });

    // Cerrar menú móvil si está abierto
    const mobileNav = document.getElementById('mobileNavPanel');
    const mobileBtn = document.getElementById('mobileMenuBtn');
    if (mobileNav) mobileNav.hidden = true;
    if (mobileBtn) mobileBtn.setAttribute('aria-expanded', 'false');

    if (updateHash && window.location.hash !== `#${target}`) {
      history.pushState({ view: target }, '', `#${target}`);
    }

    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function handleInitialRoute() {
    const rawHash = (window.location.hash || '#inicio').replace('#', '').trim();
    navigateTo(VALID_VIEWS.includes(rawHash) ? rawHash : 'inicio', false);
  }

  // =========================================================================
  // ILUSTRACIONES SVG LIMPIAS PARA FICHAS MEDICUBE (LISTAS PARA /assets)
  // =========================================================================
  function getProductSVG(type, line) {
    const accent = line === 'kojic' ? '#E69F23' : '#C22768';
    const soft = line === 'kojic' ? '#FDF5DF' : '#FDEEF4';
    switch (type) {
      case 'serum':
        return `<svg viewBox="0 0 110 120" fill="none" aria-hidden="true">
          <rect x="33" y="40" width="44" height="68" rx="12" fill="#FFFFFF" stroke="#6D0E36" stroke-width="2"/>
          <rect x="41" y="54" width="28" height="38" rx="6" fill="${soft}"/>
          <rect x="46" y="26" width="18" height="14" rx="3" fill="#6D0E36"/>
          <rect x="51" y="10" width="8" height="17" rx="4" fill="${accent}"/>
          <circle cx="55" cy="73" r="6" fill="${accent}" fill-opacity="0.25"/>
          <circle cx="55" cy="73" r="2.8" fill="${accent}"/>
        </svg>`;
      case 'jar':
        return `<svg viewBox="0 0 110 120" fill="none" aria-hidden="true">
          <rect x="24" y="44" width="62" height="58" rx="16" fill="#FFFFFF" stroke="#6D0E36" stroke-width="2"/>
          <rect x="28" y="30" width="54" height="16" rx="6" fill="${accent}"/>
          <rect x="34" y="58" width="42" height="30" rx="8" fill="${soft}"/>
          <circle cx="46" cy="73" r="4" fill="${accent}" fill-opacity="0.65"/>
          <circle cx="56" cy="69" r="3.5" fill="${accent}" fill-opacity="0.45"/>
          <circle cx="64" cy="75" r="4.5" fill="${accent}" fill-opacity="0.8"/>
        </svg>`;
      case 'mask':
      case 'eyepatch':
        return `<svg viewBox="0 0 110 120" fill="none" aria-hidden="true">
          <rect x="24" y="18" width="62" height="84" rx="12" fill="#FFFFFF" stroke="#6D0E36" stroke-width="2"/>
          <rect x="32" y="32" width="46" height="56" rx="8" fill="${soft}"/>
          <circle cx="55" cy="58" r="14" fill="${accent}" fill-opacity="0.2" stroke="${accent}" stroke-width="1.6"/>
          <path d="M49 58h12M55 52v12" stroke="${accent}" stroke-width="2" stroke-linecap="round"/>
        </svg>`;
      case 'mist':
        return `<svg viewBox="0 0 110 120" fill="none" aria-hidden="true">
          <rect x="35" y="42" width="40" height="66" rx="12" fill="#FFFFFF" stroke="#6D0E36" stroke-width="2"/>
          <rect x="43" y="22" width="24" height="20" rx="5" fill="${accent}"/>
          <rect x="42" y="56" width="26" height="38" rx="6" fill="${soft}"/>
          <circle cx="84" cy="24" r="2.2" fill="${accent}"/><circle cx="91" cy="30" r="2.2" fill="${accent}"/><circle cx="84" cy="36" r="2.2" fill="${accent}"/>
        </svg>`;
      case 'toner':
      case 'cleanser':
        return `<svg viewBox="0 0 110 120" fill="none" aria-hidden="true">
          <rect x="32" y="30" width="46" height="78" rx="14" fill="#FFFFFF" stroke="#6D0E36" stroke-width="2"/>
          <rect x="44" y="14" width="22" height="16" rx="4" fill="#6D0E36"/>
          <rect x="40" y="48" width="30" height="44" rx="6" fill="${soft}"/>
          <line x1="46" y1="64" x2="64" y2="64" stroke="${accent}" stroke-width="2.2" stroke-linecap="round"/>
          <line x1="48" y1="74" x2="62" y2="74" stroke="#6D0E36" stroke-width="1.5" stroke-linecap="round"/>
        </svg>`;
      case 'pads':
        return `<svg viewBox="0 0 110 120" fill="none" aria-hidden="true">
          <rect x="22" y="42" width="66" height="60" rx="18" fill="#FFFFFF" stroke="#6D0E36" stroke-width="2"/>
          <rect x="26" y="28" width="58" height="16" rx="6" fill="#6D0E36"/>
          <circle cx="55" cy="72" r="16" fill="${soft}" stroke="${accent}" stroke-width="2"/>
          <text x="55" y="76" text-anchor="middle" font-size="9" font-weight="700" fill="#6D0E36">PAD</text>
        </svg>`;
      case 'device':
        return `<svg viewBox="0 0 110 120" fill="none" aria-hidden="true">
          <rect x="40" y="18" width="30" height="86" rx="15" fill="#E01E7A" fill-opacity="0.18" stroke="#6D0E36" stroke-width="2"/>
          <ellipse cx="55" cy="30" rx="11" ry="8" fill="#FFFFFF" stroke="#C22768" stroke-width="2"/>
          <circle cx="55" cy="60" r="6" fill="#C22768"/>
          <circle cx="55" cy="76" r="4" fill="#6D0E36"/>
        </svg>`;
      default:
        return `<svg viewBox="0 0 110 120" fill="none" aria-hidden="true">
          <rect x="35" y="22" width="40" height="72" rx="10" fill="${soft}" stroke="#6D0E36" stroke-width="2"/>
          <rect x="43" y="94" width="24" height="14" rx="4" fill="${accent}"/>
          <rect x="42" y="40" width="26" height="36" rx="6" fill="#FFFFFF"/>
        </svg>`;
    }
  }

  function renderProductCardHTML(p) {
    const mediaInner = p.asset
      ? `<img
            src="${p.asset}"
            alt="${escapeHtml(p.name)} de ${escapeHtml(p.brand)} — ${escapeHtml(p.category)} en Roma's Beauty"
            width="240"
            height="240"
            class="product-img"
            loading="lazy"
            decoding="async"
          />`
      : `<div class="product-visual-fallback" data-line="${p.line || 'collagen'}">
            ${getProductSVG(p.visualType, p.line)}
            ${p.pendingPhotoNote ? `<span class="product-pending-tag">${escapeHtml(p.pendingPhotoNote)}</span>` : ''}
          </div>`;

    // Tarjeta limpia exclusiva de Perfumería: solo imagen, marca, nombre y precio exacto
    if (p.isPerfume) {
      return `
        <article class="product-card is-perfume" data-product-id="${p.id}">
          <div class="product-media">
            <span class="product-brand-badge">${escapeHtml(p.brand)}</span>
            <span class="product-category-chip">Perfumería</span>
            ${mediaInner}
          </div>
          <div class="product-body">
            <div>
              <p class="perfume-brand-kicker">${escapeHtml(p.brand)}${p.perfumeLine ? ` · ${escapeHtml(p.perfumeLine)}` : ''}</p>
              <h3 class="product-title">${escapeHtml(p.name)}</h3>
            </div>
            <div>
              <div class="product-price-row">
                <span class="product-price">$${Number(p.price).toFixed(2)} <small>USD</small></span>
                <span class="product-bs-ref">≈ ${formatBs(p.price)}</span>
              </div>
              <div class="product-actions">
                <button type="button" class="btn btn-primary btn-sm" data-add-product="${p.id}">Agregar a la bolsa</button>
              </div>
            </div>
          </div>
        </article>
      `;
    }

    const skinBadges = p.useTag
      ? `<span class="skin-tag">${escapeHtml(p.useTag)}</span>`
      : (p.skinTypes && p.skinTypes.length === 4)
        ? '<span class="skin-tag">Todo tipo de piel</span>'
        : (p.skinTypes || []).map((s) => `<span class="skin-tag">Piel ${s}</span>`).join('');

    return `
      <article class="product-card" data-product-id="${p.id}">
        <div class="product-media">
          <span class="product-brand-badge">${escapeHtml(p.brand)}</span>
          <span class="product-category-chip">${escapeHtml(p.category)}</span>
          ${mediaInner}
        </div>
        <div class="product-body">
          <div class="skin-tags-row">${skinBadges}</div>
          <h3 class="product-title">${escapeHtml(p.name)}</h3>
          <p class="product-tech-note">${escapeHtml(p.techNote || '')}</p>
          <p class="product-benefit">${escapeHtml(p.summary || '')}</p>
          <div class="product-price-row">
            <span class="product-price">$${Number(p.price).toFixed(2)} <small>USD</small></span>
            <span class="product-bs-ref">≈ ${formatBs(p.price)}</span>
          </div>
          <div class="product-actions">
            <button type="button" class="btn btn-outline-wine btn-sm" data-open-product="${p.id}">Ver detalle</button>
            <button type="button" class="btn btn-primary btn-sm" data-add-product="${p.id}">Agregar</button>
          </div>
        </div>
      </article>
    `;
  }

  function populateBrandSelect() {
    const sel = document.getElementById('brandFilterSelect');
    if (!sel) return;
    const skincareCounts = {};
    const makeupCapilarCounts = {};
    const perfumeCounts = {};

    ALL_PRODUCTS.forEach((p) => {
      if (p.isPerfume) {
        perfumeCounts[p.brand] = (perfumeCounts[p.brand] || 0) + 1;
      } else if (p.category === 'Maquillaje' || p.category === 'Capilar y Corporal') {
        makeupCapilarCounts[p.brand] = (makeupCapilarCounts[p.brand] || 0) + 1;
      } else {
        skincareCounts[p.brand] = (skincareCounts[p.brand] || 0) + 1;
      }
    });

    const buildOpts = (obj) =>
      Object.keys(obj)
        .sort((a, b) => a.localeCompare(b, 'es'))
        .map((brand) => {
          const totalForBrand = ALL_PRODUCTS.filter((x) => x.brand === brand).length;
          return `<option value="${escapeHtml(brand)}">${escapeHtml(brand)} (${totalForBrand})</option>`;
        })
        .join('');

    // Evitar duplicar marcas que aparecen en skincare y capilar (ej. ZOAH)
    Object.keys(skincareCounts).forEach((b) => delete makeupCapilarCounts[b]);

    sel.innerHTML = `
      <option value="Todas">Todas las marcas (${ALL_PRODUCTS.length})</option>
      <optgroup label="Skincare Coreano y Dermocosmética">${buildOpts(skincareCounts)}</optgroup>
      <optgroup label="Maquillaje y Capilar / Corporal">${buildOpts(makeupCapilarCounts)}</optgroup>
      <optgroup label="Perfumería">${buildOpts(perfumeCounts)}</optgroup>
    `;
    sel.value = state.selectedBrand;
  }

  function syncBrandFilterUI() {
    const sel = document.getElementById('brandFilterSelect');
    if (sel) sel.value = state.selectedBrand;
    document.querySelectorAll('[data-filter-brand]').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.filterBrand === state.selectedBrand);
    });
  }

  // =========================================================================
  // RENDERIZADO: INICIO, TIENDA ROMA'S BEAUTY, KITS Y ACADEMY
  // =========================================================================
  const CURATED_SHOWCASE_LIMIT = 6;
  const SKINCARE_CATEGORIES = new Set([
    'Sérums y Esencias',
    'Cremas y Bálsamos',
    'Protectores Solares',
    'Mascarillas y Parches',
    'Tónicos y Pads',
    'Limpiadores',
    'Dispositivos y Kits',
  ]);

  function pickUniqueProducts(candidates, limit) {
    const seen = new Set();
    const out = [];
    for (const item of candidates) {
      if (!item || seen.has(item.id)) continue;
      seen.add(item.id);
      out.push(item);
      if (out.length >= limit) break;
    }
    return out;
  }

  function getCuratedShowcaseList(list, limit = CURATED_SHOWCASE_LIMIT) {
    const isDefaultAll =
      state.selectedCollection === 'destacados' &&
      state.selectedCategory === 'Todas' &&
      state.selectedBrand === 'Todas' &&
      state.selectedSkin === 'Todos' &&
      state.searchQuery.trim() === '';

    if (!isDefaultAll) {
      return list.slice(0, limit);
    }

    const byId = (id) => list.find((p) => p.id === id);
    const firstMakeup =
      list.find((p) => p.category === 'Maquillaje' && /blush|petal|lip/i.test(p.name)) ||
      list.find((p) => p.category === 'Maquillaje');
    const firstPerfume =
      list.find((p) => p.category === 'Perfumería' && /yara|lattafa|lancome|lancôme/i.test(`${p.brand} ${p.name}`)) ||
      list.find((p) => p.category === 'Perfumería');
    const flagship = [
      byId('med-1'),
      byId('skin1004-4'),
      byId('anua-1'),
      byId('med-4'),
      firstMakeup,
      firstPerfume,
      ...list,
    ];
    return pickUniqueProducts(flagship, limit);
  }

  function renderHomePreviews() {
    const prodGrid = document.getElementById('homeFeaturedProducts');
    if (prodGrid) {
      const byId = (id) => ALL_PRODUCTS.find((p) => p.id === id);
      const flagshipMakeup =
        ALL_PRODUCTS.find((p) => p.category === 'Maquillaje' && /blush|petal|lip/i.test(p.name)) ||
        ALL_PRODUCTS.find((p) => p.category === 'Maquillaje');
      const flagshipPerfume =
        ALL_PRODUCTS.find((p) => p.category === 'Perfumería' && /yara|lattafa|lancome|lancôme/i.test(`${p.brand} ${p.name}`)) ||
        ALL_PRODUCTS.find((p) => p.category === 'Perfumería');
      let featured = [];
      if (state.homeTab === 'skincare') {
        featured = pickUniqueProducts(
          [byId('med-1'), byId('med-4'), byId('skin1004-4'), byId('anua-1'), ...ALL_PRODUCTS.filter((p) => SKINCARE_CATEGORIES.has(p.category))],
          4
        );
      } else if (state.homeTab === 'maquillaje') {
        featured = pickUniqueProducts([flagshipMakeup, ...ALL_PRODUCTS.filter((p) => p.category === 'Maquillaje')], 4);
      } else if (state.homeTab === 'perfumeria') {
        featured = pickUniqueProducts([flagshipPerfume, ...ALL_PRODUCTS.filter((p) => p.category === 'Perfumería')], 4);
      } else {
        featured = pickUniqueProducts(
          [
            byId('med-1'),
            byId('skin1004-4'),
            flagshipMakeup,
            flagshipPerfume,
            byId('med-4'),
            byId('med-14'),
          ],
          4
        );
      }
      prodGrid.innerHTML = featured.map(renderProductCardHTML).join('');
    }

    const courseGrid = document.getElementById('homeFeaturedCourses');
    if (courseGrid) {
      courseGrid.innerHTML = COURSES.slice(0, 2).map(renderCourseCardHTML).join('');
    }
  }

  function getFilteredProducts() {
    const q = state.searchQuery.trim().toLowerCase();
    return ALL_PRODUCTS.filter((p) => {
      let colOk = true;
      if (state.selectedCollection === 'skincare') {
        colOk = SKINCARE_CATEGORIES.has(p.category);
      } else if (state.selectedCollection === 'maquillaje') {
        colOk = p.category === 'Maquillaje';
      } else if (state.selectedCollection === 'perfumeria') {
        colOk = p.category === 'Perfumería';
      } else if (state.selectedCollection === 'capilar') {
        colOk = p.category === 'Capilar y Corporal';
      }
      const brandOk = state.selectedBrand === 'Todas' || p.brand === state.selectedBrand;
      const catOk = state.selectedCategory === 'Todas' || p.category === state.selectedCategory;
      const skinOk = state.selectedSkin === 'Todos' || (p.skinTypes && p.skinTypes.includes(state.selectedSkin));
      const searchOk =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        (p.summary || '').toLowerCase().includes(q) ||
        (p.techNote || '').toLowerCase().includes(q) ||
        (p.perfumeLine || '').toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      return colOk && brandOk && catOk && skinOk && searchOk;
    });
  }

  const CATEGORY_META = {
    'Sérums y Esencias': {
      subtitle: 'Activos concentrados y cuidado diario',
      img: '/assets-medicube/med-01-pdrn-pink-peptide-serum.jpg',
    },
    'Cremas y Bálsamos': {
      subtitle: 'Hidratación profunda y barrera cutánea',
      img: '/assets-medicube/med-04-pdrn-pink-collagen-capsule-cream.png',
    },
    'Protectores Solares': {
      subtitle: 'Protección FPS 50+ ligera para clima tropical',
      img: '/assets-marcas/skin1004-04-hyalu-cica-sun-serum.png',
    },
    'Mascarillas y Parches': {
      subtitle: 'Efecto glass skin y tratamiento intensivo',
      img: '/assets-medicube/med-02-pdrn-pink-collagen-gel-mask.png',
    },
    'Tónicos y Pads': {
      subtitle: 'Equilibrio de pH y textura luminosa',
      img: '/assets-medicube/med-07-pdrn-pink-cica-soothing-toner.png',
    },
    Limpiadores: {
      subtitle: 'Limpieza suave respetando el manto ácido',
      img: '/assets-medicube/med-09-pdrn-hydrating-gel-cleanser.png',
    },
    Maquillaje: {
      subtitle: 'Color, luminosidad y acabado profesional',
      img: '/assets-marcas/aoa-04-petal-pop-blush.png',
    },
    'Capilar y Corporal': {
      subtitle: 'Suavidad corporal y protección térmica',
      img: '/assets-marcas/eos-01-vanilla-cashmere-lotion.png',
    },
    'Dispositivos y Kits': {
      subtitle: 'Tecnología coreana y sets de rutina',
      img: '/assets-medicube/med-08-age-r-booster-pro-pink.png',
    },
    'Perfumería': {
      subtitle: 'Fragancias originales y colección árabe curadas por Dalinda Guzmán',
      img: '/assets/dalinda-perfumeria-thameen.jpg',
    },
  };

  function updateCategoryFocusBanner(listCount) {
    const banner = document.getElementById('categoryFocusBanner');
    if (!banner) return;
    const cat = state.selectedCategory;
    const meta = CATEGORY_META[cat];
    if (!meta || cat === 'Todas') {
      banner.hidden = true;
      return;
    }
    const imgEl = document.getElementById('categoryFocusImg');
    const titleEl = document.getElementById('categoryFocusTitle');
    const subEl = document.getElementById('categoryFocusSubtitle');
    const countEl = document.getElementById('categoryFocusCount');
    if (imgEl) {
      imgEl.src = meta.img;
      imgEl.alt = cat;
    }
    if (titleEl) titleEl.textContent = cat;
    if (subEl) subEl.textContent = meta.subtitle;
    if (countEl) {
      countEl.textContent = `${listCount} ${listCount === 1 ? 'producto' : 'productos'}`;
    }
    banner.hidden = false;
  }

  function syncShopCollectionTabsUI() {
    document.querySelectorAll('#shopCollectionTabs [data-shop-collection]').forEach((btn) => {
      const active = btn.dataset.shopCollection === state.selectedCollection;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
  }

  function renderShopCatalog() {
    const grid = document.getElementById('productsGrid');
    const countEl = document.getElementById('catalogCountText');
    const resetBtn = document.getElementById('resetShopFiltersBtn');
    const emptyEl = document.getElementById('emptyCatalogState');
    const carouselNav = document.getElementById('shopCarouselNav');
    const expandBar = document.getElementById('catalogExpandBar');
    const expandKicker = document.getElementById('catalogExpandKicker');
    const expandMeta = document.getElementById('catalogExpandMeta');
    const expandBtn = document.getElementById('toggleCatalogExpandBtn');
    if (!grid) return;

    const list = getFilteredProducts();
    updateCategoryFocusBanner(list.length);

    const hasCustom =
      state.searchQuery.trim() !== '' ||
      state.selectedCollection !== 'destacados' ||
      state.selectedBrand !== 'Todas' ||
      state.selectedCategory !== 'Todas' ||
      state.selectedSkin !== 'Todos';

    if (resetBtn) resetBtn.hidden = !hasCustom;

    if (list.length === 0) {
      grid.innerHTML = '';
      grid.classList.remove('is-curated-carousel');
      if (carouselNav) carouselNav.hidden = true;
      if (expandBar) expandBar.hidden = true;
      if (countEl) countEl.textContent = '0 productos encontrados con los filtros actuales';
      if (emptyEl) emptyEl.hidden = false;
      return;
    }

    if (emptyEl) emptyEl.hidden = true;

    const isCarousel = !state.shopCatalogExpanded;
    const visibleList = isCarousel ? getCuratedShowcaseList(list, CURATED_SHOWCASE_LIMIT) : list;
    const hasMore = list.length > visibleList.length;

    grid.classList.toggle('is-curated-carousel', isCarousel);
    grid.innerHTML = visibleList.map(renderProductCardHTML).join('');
    if (isCarousel) {
      grid.scrollLeft = 0;
    }

    if (carouselNav) {
      carouselNav.hidden = !isCarousel || visibleList.length <= 1;
    }

    if (countEl) {
      const scopeLabel = state.selectedBrand === 'Todas' ? 'del catálogo' : `de ${state.selectedBrand}`;
      if (isCarousel && hasMore) {
        countEl.textContent = `Selección curada · ${visibleList.length} de ${list.length} productos ${scopeLabel}`;
      } else {
        countEl.textContent = `Catálogo completo · Mostrando ${visibleList.length} de ${ALL_PRODUCTS.length} productos ${scopeLabel}`;
      }
    }

    if (expandBar && expandBtn) {
      if (list.length <= CURATED_SHOWCASE_LIMIT) {
        expandBar.hidden = true;
      } else {
        expandBar.hidden = false;
        if (isCarousel) {
          if (expandKicker) expandKicker.textContent = "Selección curada de Roma's Beauty";
          if (expandMeta) {
            expandMeta.textContent = `Mostrando ${visibleList.length} destacados de ${list.length} productos originales disponibles con envío a Venezuela.`;
          }
          expandBtn.className = 'btn btn-primary';
          expandBtn.textContent =
            list.length === ALL_PRODUCTS.length
              ? `Ver catálogo completo (${list.length} productos) ↓`
              : `Mostrar todos los productos (${list.length}) ↓`;
        } else {
          if (expandKicker) expandKicker.textContent = 'Catálogo completo desplegado';
          if (expandMeta) {
            expandMeta.textContent = `Estás explorando los ${list.length} productos disponibles en esta selección.`;
          }
          expandBtn.className = 'btn btn-outline-wine';
          expandBtn.textContent = `Volver a selección curada (${CURATED_SHOWCASE_LIMIT} destacados) ↑`;
        }
      }
    }
  }

  function renderKits() {
    const grid = document.getElementById('kitsGrid');
    if (!grid) return;

    const kitThumbs = {
      'kit-1': [
        '/assets-medicube/med-07-pdrn-pink-cica-soothing-toner.png',
        '/assets-medicube/med-22-collagen-jelly-cream.png',
        '/assets-medicube/med-10-pdrn-pink-glutathione-cleansing-foam.jpg',
        '/assets-medicube/med-20-pdrn-pink-collagen-jelly-eye-mask.png',
      ],
      'kit-2': [
        '/assets-medicube/med-01-pdrn-pink-peptide-serum.jpg',
        '/assets-medicube/med-04-pdrn-pink-collagen-capsule-cream.png',
        '/assets-medicube/med-02-pdrn-pink-collagen-gel-mask.png',
      ],
      'kit-3': [
        '/assets-medicube/med-14-kojic-acid-turmeric-niacinamide-serum.png',
        '/assets-medicube/med-17-kojic-acid-turmeric-pad-70pcs.png',
        '/assets-medicube/med-15-kojic-acid-turmeric-resurfacing-toner.png',
      ],
      'kit-4': [
        '/assets-medicube/med-08-age-r-booster-pro-pink.png',
        '/assets-medicube/med-01-pdrn-pink-peptide-serum.jpg',
        '/assets-medicube/med-06-pdrn-pink-collagen-glow-jelly-mist.png',
      ],
    };

    grid.innerHTML = STUDENT_KITS.map(
      (kit) => `
      <article class="kit-card">
        <div class="kit-top-row">
          <span class="pill-fuchsia">${kit.badge}</span>
          <span class="pill-wine">Envío a Venezuela</span>
        </div>
        <div class="kit-thumbs-row">
          ${(kitThumbs[kit.id] || []).map((src, idx) => `<img src="${src}" alt="Producto ${idx + 1} incluido en ${escapeHtml(kit.name)}" width="68" height="68" loading="lazy" decoding="async" />`).join('')}
        </div>
        <h3 class="kit-title">${escapeHtml(kit.name)}</h3>
        <p class="kit-desc">${escapeHtml(kit.description)}</p>
        <div class="kit-includes-box">
          <h4>Productos Medicube incluidos:</h4>
          <ul>${kit.includes.map((i) => `<li>${escapeHtml(i)}</li>`).join('')}</ul>
        </div>
        <div class="kit-footer">
          <div>
            <span class="kit-price">$${kit.price.toFixed(2)} <small>USD</small></span>
            <div class="product-bs-ref">≈ ${formatBs(kit.price)}</div>
          </div>
          <button type="button" class="btn btn-primary" data-add-kit="${kit.id}">
            Agregar Kit a la bolsa
          </button>
        </div>
      </article>`
    ).join('');
  }

  function getRemainingSeats(course) {
    const booked = Number(state.serverBookedSeats[course.id] || 0);
    return Math.max(0, course.totalSeats - booked);
  }

  function renderCourseCardHTML(course) {
    const rem = getRemainingSeats(course);
    const soldOut = rem === 0;
    const seatLabel = soldOut ? 'Cupos agotados' : `${rem} ${rem === 1 ? 'cupo disponible' : 'cupos disponibles'}`;

    return `
      <article class="course-card ${course.featured ? 'is-featured' : ''}">
        <div class="course-top-row">
          <span class="course-modality-badge">${course.modality}</span>
          <span class="course-seats-badge ${soldOut ? 'is-soldout' : ''}">${seatLabel}</span>
        </div>
        <h3 class="course-title">${escapeHtml(course.title)}</h3>
        <div class="course-meta-list">
          <span>⏱ ${course.duration}</span>
          <span>📅 ${course.cohorts[0]}</span>
        </div>
        <div class="course-syllabus-box">
          <h4>Resumen del programa</h4>
          <p>${escapeHtml(course.summary)}</p>
        </div>
        <div class="course-price-footer">
          <span class="course-price">$${course.price.toFixed(2)} <small>USD</small></span>
          <span class="course-no-shipping">Matrícula directa · Sin envío</span>
        </div>
        <button
          type="button"
          class="btn btn-primary btn-block"
          data-open-course="${course.id}"
          ${soldOut ? 'disabled' : ''}
        >
          ${soldOut ? 'Sin cupos disponibles' : 'Ver Temario e Inscribirme'}
        </button>
      </article>
    `;
  }

  function renderCourses() {
    const grid = document.getElementById('coursesGrid');
    if (grid) {
      const filtered = COURSES.filter(
        (c) => state.courseFilter === 'Todos' || c.modalityGroup === state.courseFilter
      );
      grid.innerHTML = filtered.map(renderCourseCardHTML).join('');
    }

    const heroSeats = document.getElementById('heroCourseSeats');
    if (heroSeats) {
      const rem = getRemainingSeats(COURSES[0]);
      heroSeats.textContent = rem > 0 ? `${rem} cupos disponibles` : 'Cupos agotados';
    }
  }

  // =========================================================================
  // CALCULADORA DE ENVÍOS VENEZUELA
  // =========================================================================
  function calcShipping(city, subtotalAfterDiscount, mode = 'Envío Nacional / Delivery') {
    if (subtotalAfterDiscount <= 0 || mode !== 'Envío Nacional / Delivery') {
      return { cost: 0, isFree: true, remaining: Math.max(0, FREE_SHIPPING_THRESHOLD - subtotalAfterDiscount) };
    }
    const info = SHIPPING_CITIES[city] || SHIPPING_CITIES['Lechería / Puerto La Cruz'];
    if (subtotalAfterDiscount >= FREE_SHIPPING_THRESHOLD) {
      return { cost: 0, isFree: true, remaining: 0 };
    }
    return {
      cost: info.cost,
      isFree: false,
      remaining: Math.max(0, FREE_SHIPPING_THRESHOLD - subtotalAfterDiscount),
    };
  }

  function updateShippingCalculatorUI() {
    const sel = document.getElementById('shippingCitySelect');
    const input = document.getElementById('shippingAmountInput');
    const range = document.getElementById('shippingAmountRange');
    const costEl = document.getElementById('calcCostValue');
    if (!sel || !costEl) return;

    sel.value = state.selectedCity;
    const info = SHIPPING_CITIES[state.selectedCity] || SHIPPING_CITIES['Lechería / Puerto La Cruz'];
    const sim = Math.max(0, Number(state.shippingSimAmount) || 0);
    if (input && Number(input.value) !== sim) input.value = sim;
    if (range) range.value = Math.min(150, sim);

    const calc = calcShipping(state.selectedCity, sim);
    const pct = Math.min(100, Math.round((sim / FREE_SHIPPING_THRESHOLD) * 100));

    document.getElementById('calcCityLabel').textContent = state.selectedCity;
    document.getElementById('calcEtaLabel').textContent = info.eta;
    document.getElementById('calcCourierText').textContent = info.courier;

    if (sim === 0) {
      costEl.textContent = formatUSD(info.cost);
      costEl.classList.remove('is-free');
      document.getElementById('calcProgressMessage').innerHTML = 'Alcanza <strong>$75.00 USD</strong> para Envío Gratis';
    } else if (calc.isFree) {
      costEl.textContent = '¡ENVÍO GRATIS!';
      costEl.classList.add('is-free');
      document.getElementById('calcProgressMessage').innerHTML = `🎉 <strong>¡Felicidades! Envío GRATIS</strong> a ${state.selectedCity}`;
    } else {
      costEl.textContent = formatUSD(calc.cost);
      costEl.classList.remove('is-free');
      document.getElementById('calcProgressMessage').innerHTML = `Te faltan <strong>${formatUSD(calc.remaining)}</strong> para Envío Gratis`;
    }

    document.getElementById('calcProgressPercent').textContent = `${pct}%`;
    document.getElementById('calcProgressFill').style.width = `${pct}%`;
    document.getElementById('calcEstimatedTotal').textContent = formatUSD(sim + (sim > 0 ? calc.cost : 0));
  }

  // =========================================================================
  // FLUJO A: BOLSA DE PRODUCTOS FÍSICOS Y KITS (NUNCA MEZCLA CURSOS)
  // =========================================================================
  function getCartTotals(modeOverride) {
    const subtotal = state.cart.reduce((sum, i) => sum + i.price * i.qty, 0);
    const discount = state.couponCode === VIP_COUPON_CODE ? subtotal * VIP_COUPON_RATE : 0;
    const discountedSubtotal = Math.max(0, subtotal - discount);
    const mode = modeOverride || state.deliveryMode;
    const ship = calcShipping(state.selectedCity, discountedSubtotal, mode);
    const shippingCost = subtotal > 0 ? ship.cost : 0;
    const grandTotal = discountedSubtotal + shippingCost;
    const totalItems = state.cart.reduce((sum, i) => sum + i.qty, 0);

    return {
      subtotal,
      discount,
      discountedSubtotal,
      shippingCost,
      isFreeShipping: subtotal > 0 && ship.isFree,
      remainingForFree: ship.remaining,
      grandTotal,
      totalItems,
    };
  }

  function addItemToCart(item) {
    const existing = state.cart.find((c) => c.id === item.id);
    if (existing) existing.qty += 1;
    else state.cart.push({ ...item, qty: 1 });

    const totals = getCartTotals('Envío Nacional / Delivery');
    state.shippingSimAmount = totals.discountedSubtotal;

    saveState();
    renderCartUI();
    updateShippingCalculatorUI();
    showToast(`✓ Agregado a tu bolsa: ${item.title}`);
  }

  function updateQty(itemId, delta) {
    const idx = state.cart.findIndex((i) => i.id === itemId);
    if (idx === -1) return;
    state.cart[idx].qty += delta;
    if (state.cart[idx].qty <= 0) state.cart.splice(idx, 1);

    const totals = getCartTotals('Envío Nacional / Delivery');
    if (totals.subtotal > 0) state.shippingSimAmount = totals.discountedSubtotal;

    saveState();
    renderCartUI();
    updateShippingCalculatorUI();
  }

  function removeItem(itemId) {
    state.cart = state.cart.filter((i) => i.id !== itemId);
    saveState();
    renderCartUI();
    updateShippingCalculatorUI();
  }

  function applyCoupon(rawCode, openBag = false) {
    const code = String(rawCode || '').trim().toUpperCase();
    const fb = document.getElementById('couponFeedback');
    const input = document.getElementById('couponInput');

    if (code === VIP_COUPON_CODE) {
      state.couponCode = VIP_COUPON_CODE;
      if (input) input.value = VIP_COUPON_CODE;
      if (fb) {
        fb.textContent = '✓ Cupón VIP GLOW15 aplicado (15% OFF).';
        fb.className = 'coupon-feedback is-success';
      }
      saveState();
      renderCartUI();
      updateFlujoACheckoutSummary();
      showToast('✨ Cupón GLOW15 activado: 15% OFF en tus productos');
      if (openBag && state.cart.length > 0) openCartDrawer();
    } else if (!code) {
      state.couponCode = null;
      if (fb) {
        fb.textContent = 'Cupón eliminado.';
        fb.className = 'coupon-feedback';
      }
      saveState();
      renderCartUI();
      updateFlujoACheckoutSummary();
    } else {
      if (fb) {
        fb.textContent = 'Código no válido. Usa GLOW15 para obtener 15% OFF.';
        fb.className = 'coupon-feedback is-error';
      }
      showToast('Cupón no válido. Usa GLOW15');
    }
  }

  function renderCartUI() {
    const totals = getCartTotals('Envío Nacional / Delivery');
    const badge = document.getElementById('cartCountBadge');
    if (badge) badge.textContent = String(totals.totalItems);

    const msgEl = document.getElementById('cartShippingMessage');
    const fillEl = document.getElementById('cartShippingFill');
    if (msgEl && fillEl) {
      if (totals.isFreeShipping) {
        msgEl.innerHTML = `🎉 <strong>¡Felicidades! Tienes ENVÍO GRATIS incluido</strong> a ${state.selectedCity}.`;
        fillEl.style.width = '100%';
      } else {
        const pct = Math.min(100, Math.round((totals.discountedSubtotal / FREE_SHIPPING_THRESHOLD) * 100));
        msgEl.innerHTML = `¡Te faltan <strong>${formatUSD(totals.remainingForFree)}</strong> para obtener <strong>ENVÍO GRATIS</strong> a toda Venezuela!`;
        fillEl.style.width = `${pct}%`;
      }
    }

    const listEl = document.getElementById('cartItemsList');
    const emptyEl = document.getElementById('cartEmptyState');
    const secEl = document.getElementById('cartCheckoutSection');
    const footerEl = document.getElementById('cartDrawerFooter');

    if (state.cart.length === 0) {
      if (listEl) listEl.innerHTML = '';
      if (emptyEl) emptyEl.hidden = false;
      if (secEl) secEl.hidden = true;
      if (footerEl) footerEl.hidden = true;
      return;
    }

    if (emptyEl) emptyEl.hidden = true;
    if (secEl) secEl.hidden = false;
    if (footerEl) footerEl.hidden = false;

    if (listEl) {
      listEl.innerHTML = state.cart
        .map(
          (i) => `
          <div class="cart-item-card">
            <div>
              <span class="cart-item-type">${escapeHtml(i.brand || "Roma's Beauty")}</span>
              <h4 class="cart-item-title">${escapeHtml(i.title)}</h4>
              <p class="cart-item-meta">${escapeHtml(i.meta || '')}</p>
            </div>
            <div class="cart-item-controls">
              <span class="cart-item-price">$${(i.price * i.qty).toFixed(2)}</span>
              <div class="qty-stepper">
                <button type="button" data-qty-delta="-1" data-item-id="${i.id}" aria-label="Disminuir">−</button>
                <span>${i.qty}</span>
                <button type="button" data-qty-delta="1" data-item-id="${i.id}" aria-label="Aumentar">+</button>
              </div>
              <button type="button" class="remove-item-btn" data-remove-id="${i.id}">Eliminar</button>
            </div>
          </div>`
        )
        .join('');
    }

    const cartCity = document.getElementById('cartCitySelect');
    if (cartCity) cartCity.value = state.selectedCity;

    if (state.couponCode === VIP_COUPON_CODE) {
      const inp = document.getElementById('couponInput');
      if (inp && !inp.value) inp.value = VIP_COUPON_CODE;
      const fb = document.getElementById('couponFeedback');
      if (fb) {
        fb.textContent = '✓ Cupón VIP GLOW15 activo (15% OFF).';
        fb.className = 'coupon-feedback is-success';
      }
    }

    document.getElementById('summarySubtotal').textContent = formatUSD(totals.subtotal);
    const discRow = document.getElementById('summaryDiscountRow');
    discRow.hidden = totals.discount <= 0;
    document.getElementById('summaryDiscount').textContent = `-${formatUSD(totals.discount)}`;
    document.getElementById('summaryShippingLabel').textContent = `Envío (${state.selectedCity})`;
    document.getElementById('summaryShipping').textContent = totals.isFreeShipping ? 'GRATIS 🎉' : formatUSD(totals.shippingCost);
    document.getElementById('summaryTotal').textContent = formatUSD(totals.grandTotal);
    document.getElementById('summaryBsTotal').textContent = formatBs(totals.grandTotal);
  }

  // =========================================================================
  // PASARELA DE PAGOS UNIFICADA (IDÉNTICA EN FLUJO A Y FLUJO B)
  // =========================================================================
  function getPaymentInstructionsHTML(method, amountUsd) {
    const usd = formatUSD(amountUsd);
    const bs = formatBs(amountUsd);
    const map = {
      'Pago Móvil': `
        <strong>Pago Móvil (Bolívares a tasa BCV)</strong>
        <ul>
          <li><strong>Banco:</strong> Banesco / Mercantil · <strong>Tel:</strong> 0414-0000000</li>
          <li><strong>RIF / Cédula:</strong> J-50123456-0 (Roma's Beauty / Candy Blush C.A.)</li>
          <li><strong>Monto exacto:</strong> ${bs} <small>(Ref. ${usd})</small></li>
        </ul>`,
      'Transferencia Bancaria': `
        <strong>Transferencia Bancaria Nacional (Bolívares)</strong>
        <ul>
          <li><strong>Banco Banesco:</strong> Cta. Corriente 0134-0123-45-6789012345</li>
          <li><strong>Titular:</strong> Roma's Beauty / Candy Blush C.A. · RIF J-50123456-0</li>
          <li><strong>Monto exacto:</strong> ${bs} <small>(Tasa BCV)</small></li>
        </ul>`,
      Zelle: `
        <strong>Pago vía Zelle (USD)</strong>
        <ul>
          <li><strong>Correo Zelle:</strong> pagos@candyblush.com.es</li>
          <li><strong>Titular:</strong> Roma's Beauty / Candy Blush</li>
          <li><strong>Monto exacto:</strong> ${usd}</li>
        </ul>`,
      'Binance USDT': `
        <strong>Binance Pay / USDT (TRC20 / BEP20)</strong>
        <ul>
          <li><strong>Binance Pay / Correo:</strong> pagos@candyblush.com.es</li>
          <li><strong>Red:</strong> TRC20 / BEP20 · <strong>Monto exacto:</strong> ${Number(amountUsd).toFixed(2)} USDT</li>
        </ul>`,
    };
    return map[method] || map['Pago Móvil'];
  }

  // =========================================================================
  // MODALES: DETALLE PRODUCTO, FLUJO A (CHECKOUT), FLUJO B (CURSO)
  // =========================================================================
  function openProductDetail(productId) {
    const p = ALL_PRODUCTS.find((x) => x.id === productId);
    if (!p) return;
    state.activeProductDetailId = p.id;

    document.getElementById('pdBrandCat').textContent = `${p.brand} · ${p.category}`;
    document.getElementById('pdTitle').textContent = p.name;
    document.getElementById('pdPrice').textContent = formatUSD(p.price);
    document.getElementById('pdBs').textContent = `Referencia BCV: ${formatBs(p.price)}`;

    const heroVisual = p.asset
      ? `<div class="pd-hero-img-wrap"><img src="${p.asset}" alt="${escapeHtml(p.name)} de ${escapeHtml(p.brand)}" width="360" height="360" decoding="async" class="pd-hero-img" /></div>`
      : `<div class="pd-hero-img-wrap" style="flex-direction:column;gap:8px;background:var(--blush);">${getProductSVG(p.visualType, p.line)}<span class="product-pending-tag">${escapeHtml(p.pendingPhotoNote || 'Imagen HD pendiente')}</span></div>`;

    const benefitsList = p.benefits.map((b) => `<li>${escapeHtml(b)}</li>`).join('');
    document.getElementById('pdContent').innerHTML = `
      ${heroVisual}
      <p style="margin:0;">${escapeHtml(p.summary)}</p>
      <div class="pd-box">
        <h4>Análisis Técnico (pH / Activos INCI)</h4>
        <p style="margin:0 0 6px;"><strong>${escapeHtml(p.techNote)}</strong></p>
        <p style="margin:0;color:var(--ink-muted);"><strong>Tipo de piel recomendada:</strong> ${p.skinTypes.join(', ')}</p>
      </div>
      <div class="pd-box pd-box-cream">
        <h4>Beneficios clave</h4>
        <ul>${benefitsList}</ul>
      </div>
      <div class="pd-box">
        <h4>Modo de uso recomendado</h4>
        <p style="margin:0;">${escapeHtml(p.usage)}</p>
      </div>
    `;

    openModal('productDetailModal');
  }

  function updateFlujoACheckoutSummary() {
    const totals = getCartTotals(state.deliveryMode);
    const mini = document.getElementById('checkoutOrderMini');
    if (mini) {
      const itemsLine = state.cart.map((i) => `${i.title} (×${i.qty})`).join(' · ');
      const shipLabel =
        state.deliveryMode === 'Retiro en Tienda'
          ? 'Retiro en Estudio Lechería ($0.00)'
          : totals.isFreeShipping
            ? `Envío a ${state.selectedCity}: GRATIS 🎉`
            : `Envío a ${state.selectedCity}: ${formatUSD(totals.shippingCost)}`;
      mini.innerHTML = `
        <strong>Productos (${totals.totalItems}):</strong> ${escapeHtml(itemsLine)}<br/>
        <span>${shipLabel}${totals.discount > 0 ? ` · Cupón GLOW15: -${formatUSD(totals.discount)}` : ''}</span>
      `;
    }

    document.getElementById('checkoutFinalUsd').textContent = formatUSD(totals.grandTotal);
    document.getElementById('checkoutFinalBs').textContent = `Ref. BCV: ${formatBs(totals.grandTotal)}`;
    document.getElementById('coPaymentInstructions').innerHTML = getPaymentInstructionsHTML(
      state.coPaymentMethod,
      totals.grandTotal
    );

    document.querySelectorAll('[data-co-payment]').forEach((btn) => {
      const sel = btn.dataset.coPayment === state.coPaymentMethod;
      btn.classList.toggle('is-selected', sel);
      btn.setAttribute('aria-checked', String(sel));
    });
  }

  function openFlujoACheckout() {
    if (state.cart.length === 0) {
      showToast('Agrega al menos un producto o kit a tu bolsa.');
      return;
    }
    closeCartDrawer();
    document.getElementById('checkoutForm').hidden = false;
    document.getElementById('orderConfirmationView').hidden = true;
    document.getElementById('checkoutErrorBanner').hidden = true;
    document.getElementById('coCity').value = state.selectedCity;

    const defaultRadio = document.querySelector('input[name="deliveryMode"][value="Envío Nacional / Delivery"]');
    if (defaultRadio) defaultRadio.checked = true;
    state.deliveryMode = 'Envío Nacional / Delivery';
    syncDeliveryFieldsFlujoA();
    updateFlujoACheckoutSummary();
    openModal('checkoutModal');
  }

  function syncDeliveryFieldsFlujoA() {
    const selected = document.querySelector('input[name="deliveryMode"]:checked');
    state.deliveryMode = selected ? selected.value : 'Envío Nacional / Delivery';
    const agencyField = document.getElementById('coAgencyField');
    const addrLabel = document.getElementById('coAddressLabel');
    const addrInput = document.getElementById('coAddress');

    if (state.deliveryMode === 'Retiro en Tienda') {
      if (agencyField) agencyField.hidden = true;
      if (addrLabel) addrLabel.textContent = 'Sede y horario estimado de retiro *';
      if (addrInput) addrInput.placeholder = 'Ej. Retiro en Estudio Lechería, Estado Anzoátegui, horario 3:00 PM...';
    } else {
      if (agencyField) agencyField.hidden = false;
      if (addrLabel) addrLabel.textContent = '¿A dónde enviamos? (Dirección exacta / Agencia y punto de referencia) *';
      if (addrInput) addrInput.placeholder = 'Ej. Av. Bolívar, Agencia Zoom / Urb. El Viñedo, Calle 140...';
    }
    updateFlujoACheckoutSummary();
  }

  // ---- FLUJO B: MODAL DE INSCRIPCIÓN EXCLUSIVA A CURSO ----
  function openFlujoBCourseModal(courseId) {
    const course = COURSES.find((c) => c.id === courseId);
    if (!course) return;
    const rem = getRemainingSeats(course);
    if (rem <= 0) {
      showToast('No quedan cupos disponibles para este curso.');
      return;
    }

    state.activeCourseEnrollId = course.id;
    document.getElementById('ceCourseId').value = course.id;
    document.getElementById('ceModalTitle').textContent = course.title;
    document.getElementById('courseEnrollForm').hidden = false;
    document.getElementById('courseConfirmationView').hidden = true;
    document.getElementById('ceErrorBanner').hidden = true;

    // Llenar ficha de temario + enlace a kits
    document.getElementById('ceCourseBrief').innerHTML = `
      <div><strong>Modalidad:</strong> ${course.modality} · <strong>${rem} cupos disponibles</strong> · <strong>${formatUSD(course.price)}</strong></div>
      <h4>Temario del programa:</h4>
      <ul>${course.modules.map((m) => `<li>${escapeHtml(m)}</li>`).join('')}</ul>
      <div>
        <strong>Materiales recomendados:</strong> ${escapeHtml(course.recommendedKit)} —
        <button type="button" class="link-editorial" id="jumpToKitsFromCourse">Ver en Kits para Alumnas →</button>
      </div>
    `;

    // Llenar selector de cohortes
    const cohortSel = document.getElementById('ceCohort');
    cohortSel.innerHTML = course.cohorts.map((dt) => `<option value="${escapeHtml(dt)}">${escapeHtml(dt)}</option>`).join('');

    updateFlujoBPaymentUI(course.price);
    openModal('courseEnrollModal');
  }

  function updateFlujoBPaymentUI(priceUsd) {
    const course = COURSES.find((c) => c.id === state.activeCourseEnrollId);
    const amount = priceUsd ?? (course ? course.price : 0);
    document.getElementById('ceFinalUsd').textContent = formatUSD(amount);
    document.getElementById('ceFinalBs').textContent = `Ref. BCV: ${formatBs(amount)}`;
    document.getElementById('cePaymentInstructions').innerHTML = getPaymentInstructionsHTML(
      state.cePaymentMethod,
      amount
    );
    document.querySelectorAll('[data-ce-payment]').forEach((btn) => {
      const sel = btn.dataset.cePayment === state.cePaymentMethod;
      btn.classList.toggle('is-selected', sel);
      btn.setAttribute('aria-checked', String(sel));
    });
  }

  function openCartDrawer() {
    document.getElementById('cartDrawer').classList.add('is-open');
    document.getElementById('cartDrawer').setAttribute('aria-hidden', 'false');
    document.getElementById('cartBackdrop').hidden = false;
    document.getElementById('openCartBtn').setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
  }

  function closeCartDrawer() {
    document.getElementById('cartDrawer').classList.remove('is-open');
    document.getElementById('cartDrawer').setAttribute('aria-hidden', 'true');
    document.getElementById('cartBackdrop').hidden = true;
    document.getElementById('openCartBtn').setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
  }

  function openModal(id) {
    const el = document.getElementById(id);
    if (el) {
      el.hidden = false;
      document.body.style.overflow = 'hidden';
    }
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.hidden = true;
    const cartOpen = document.getElementById('cartDrawer')?.classList.contains('is-open');
    if (!cartOpen) document.body.style.overflow = '';
  }

  function bindReceiptPreview(inputId, placeholderId, previewId, imgId, nameId) {
    document.getElementById(inputId)?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      const ph = document.getElementById(placeholderId);
      const pv = document.getElementById(previewId);
      const img = document.getElementById(imgId);
      const nm = document.getElementById(nameId);
      if (!file) {
        if (ph) ph.hidden = false;
        if (pv) pv.hidden = true;
        return;
      }
      if (nm) nm.textContent = file.name;
      const reader = new FileReader();
      reader.onload = () => {
        if (img) img.src = String(reader.result || '');
        if (ph) ph.hidden = true;
        if (pv) pv.hidden = false;
      };
      reader.readAsDataURL(file);
    });
  }

  // =========================================================================
  // EVENTOS
  // =========================================================================
  function bindEvents() {
    window.addEventListener('hashchange', handleInitialRoute);

    // Menú móvil
    document.getElementById('mobileMenuBtn')?.addEventListener('click', () => {
      const panel = document.getElementById('mobileNavPanel');
      const btn = document.getElementById('mobileMenuBtn');
      const open = panel.hidden;
      panel.hidden = !open;
      btn.setAttribute('aria-expanded', String(open));
    });

    // Tabs destacado en Hero
    document.querySelectorAll('[data-hero-tab]').forEach((tabBtn) => {
      tabBtn.addEventListener('click', () => {
        const target = tabBtn.dataset.heroTab;
        document.querySelectorAll('[data-hero-tab]').forEach((b) => {
          const active = b.dataset.heroTab === target;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-selected', String(active));
        });
        document.querySelectorAll('[data-hero-pane]').forEach((p) => {
          const active = p.dataset.heroPane === target;
          p.hidden = !active;
          p.classList.toggle('is-active', active);
        });
      });
    });

    // Pestañas rápidas de Favoritos de Roma's Beauty en Inicio
    document.querySelectorAll('#homeCollectionTabs [data-home-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.homeTab = btn.dataset.homeTab || 'destacados';
        document.querySelectorAll('#homeCollectionTabs [data-home-tab]').forEach((b) => {
          const active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-selected', active ? 'true' : 'false');
        });
        renderHomePreviews();
      });
    });

    // Pestañas de colección rápida en Tienda Roma's Beauty (mantiene vista compacta)
    document.querySelectorAll('#shopCollectionTabs [data-shop-collection]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedCollection = btn.dataset.shopCollection || 'destacados';
        state.selectedCategory = 'Todas';
        state.shopCatalogExpanded = false;
        syncShopCollectionTabsUI();
        document.querySelectorAll('[data-filter-category]').forEach((b) => {
          const active = b.dataset.filterCategory === 'Todas';
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        renderShopCatalog();
      });
    });

    // Controles de carrusel horizontal en Tienda Roma's Beauty
    const scrollShopCarousel = (dir) => {
      const grid = document.getElementById('productsGrid');
      if (!grid) return;
      const step = Math.max(300, Math.round(grid.clientWidth * 0.72));
      grid.scrollBy({ left: dir * step, behavior: 'smooth' });
    };
    document.getElementById('shopCarouselPrev')?.addEventListener('click', () => scrollShopCarousel(-1));
    document.getElementById('shopCarouselNext')?.addEventListener('click', () => scrollShopCarousel(1));

    // Botón Ver catálogo completo / Volver a selección curada
    document.getElementById('toggleCatalogExpandBtn')?.addEventListener('click', () => {
      const wasExpanded = state.shopCatalogExpanded;
      state.shopCatalogExpanded = !wasExpanded;
      renderShopCatalog();
      if (wasExpanded) {
        document.getElementById('catalogStatusRow')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });

    // Buscador y filtros de Tienda Roma's Beauty
    document.getElementById('shopSearchInput')?.addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      renderShopCatalog();
    });

    document.getElementById('brandFilterSelect')?.addEventListener('change', (e) => {
      state.selectedBrand = e.target.value;
      state.shopCatalogExpanded = false;
      syncBrandFilterUI();
      renderShopCatalog();
    });

    document.querySelectorAll('[data-filter-brand]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedBrand = btn.dataset.filterBrand;
        state.shopCatalogExpanded = false;
        syncBrandFilterUI();
        renderShopCatalog();
      });
    });

    document.querySelectorAll('[data-filter-category]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const chosen = btn.dataset.filterCategory;
        state.selectedCategory = chosen;
        state.shopCatalogExpanded = false;
        if (chosen === 'Maquillaje') {
          state.selectedCollection = 'maquillaje';
        } else if (chosen === 'Perfumería') {
          state.selectedCollection = 'perfumeria';
        } else if (chosen === 'Capilar y Corporal') {
          state.selectedCollection = 'capilar';
        } else if (chosen !== 'Todas' && SKINCARE_CATEGORIES.has(chosen)) {
          state.selectedCollection = 'skincare';
        } else {
          state.selectedCollection = 'destacados';
        }
        syncShopCollectionTabsUI();
        document.querySelectorAll('[data-filter-category]').forEach((b) => {
          const active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        renderShopCatalog();
        if (chosen !== 'Todas') {
          const banner = document.getElementById('categoryFocusBanner');
          if (banner && !banner.hidden) {
            banner.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        }
      });
    });

    document.getElementById('categoryFocusBackBtn')?.addEventListener('click', () => {
      state.selectedCategory = 'Todas';
      state.selectedCollection = 'destacados';
      state.shopCatalogExpanded = false;
      syncShopCollectionTabsUI();
      document.querySelectorAll('[data-filter-category]').forEach((b) => {
        const active = b.dataset.filterCategory === 'Todas';
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      renderShopCatalog();
      document.querySelector('.filters-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    document.getElementById('skinFilterSelect')?.addEventListener('change', (e) => {
      state.selectedSkin = e.target.value;
      state.shopCatalogExpanded = false;
      renderShopCatalog();
    });

    document.querySelectorAll('[data-filter-skin]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedSkin = btn.dataset.filterSkin;
        state.shopCatalogExpanded = false;
        const skinSel = document.getElementById('skinFilterSelect');
        if (skinSel) skinSel.value = state.selectedSkin;
        document.querySelectorAll('[data-filter-skin]').forEach((b) => b.classList.toggle('is-active', b === btn));
        renderShopCatalog();
      });
    });

    const resetShop = () => {
      state.searchQuery = '';
      state.selectedCollection = 'destacados';
      state.selectedBrand = 'Todas';
      state.selectedCategory = 'Todas';
      state.selectedSkin = 'Todos';
      state.shopCatalogExpanded = false;
      const searchInput = document.getElementById('shopSearchInput');
      if (searchInput) searchInput.value = '';
      const skinSel = document.getElementById('skinFilterSelect');
      if (skinSel) skinSel.value = 'Todos';
      syncBrandFilterUI();
      syncShopCollectionTabsUI();
      document.querySelectorAll('[data-filter-category]').forEach((b) => {
        const active = b.dataset.filterCategory === 'Todas';
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      document.querySelectorAll('[data-filter-skin]').forEach((b) => b.classList.toggle('is-active', b.dataset.filterSkin === 'Todos'));
      renderShopCatalog();
    };
    document.getElementById('resetShopFiltersBtn')?.addEventListener('click', resetShop);
    document.getElementById('emptyResetBtn')?.addEventListener('click', resetShop);

    // Filtro de modalidad en Candy Blush Academy
    document.querySelectorAll('[data-course-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.courseFilter = btn.dataset.courseFilter;
        document.querySelectorAll('[data-course-filter]').forEach((b) => b.classList.toggle('is-active', b === btn));
        renderCourses();
      });
    });

    // Delegación global de clics
    document.addEventListener('click', (e) => {
      const target = e.target;
      if (!(target instanceof Element)) return;

      // Navegación entre páginas dedicadas
      const routeLink = target.closest('[data-route]');
      if (routeLink) {
        e.preventDefault();
        closeCartDrawer();
        const jumpCat = routeLink.dataset.jumpCategory;
        navigateTo(routeLink.dataset.route, true);
        if (jumpCat && routeLink.dataset.route === 'tienda') {
          state.selectedCategory = jumpCat;
          state.shopCatalogExpanded = false;
          state.selectedCollection =
            jumpCat === 'Perfumería' ? 'perfumeria' : jumpCat === 'Maquillaje' ? 'maquillaje' : 'destacados';
          syncShopCollectionTabsUI();
          document.querySelectorAll('[data-filter-category]').forEach((b) => {
            const active = b.dataset.filterCategory === jumpCat;
            b.classList.toggle('is-active', active);
            b.setAttribute('aria-pressed', active ? 'true' : 'false');
          });
          renderShopCatalog();
          setTimeout(() => {
            document.getElementById('categoryFocusBanner')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 90);
        }
        return;
      }

      if (target.closest('#jumpToKitsFromCourse')) {
        closeModal('courseEnrollModal');
        navigateTo('kits', true);
        return;
      }

      // Abrir detalle producto Medicube
      const detailBtn = target.closest('[data-open-product]');
      if (detailBtn) {
        openProductDetail(detailBtn.dataset.openProduct);
        return;
      }

      // Agregar producto a Bolsa (Flujo A)
      const addProd = target.closest('[data-add-product]');
      if (addProd) {
        const p = ALL_PRODUCTS.find((x) => x.id === addProd.dataset.addProduct);
        if (p) addItemToCart({ id: p.id, brand: p.brand, title: p.name, price: p.price, meta: p.category });
        return;
      }

      // Agregar Kit para Alumnas a Bolsa (Flujo A)
      const addKit = target.closest('[data-add-kit]');
      if (addKit) {
        const k = STUDENT_KITS.find((x) => x.id === addKit.dataset.addKit);
        if (k) addItemToCart({ id: k.id, brand: 'Kit Alumnas', title: k.name, price: k.price, meta: 'Kit de práctica curado' });
        return;
      }

      // Abrir inscripción exclusiva de curso (Flujo B)
      const courseBtn = target.closest('[data-open-course]');
      if (courseBtn) {
        openFlujoBCourseModal(courseBtn.dataset.openCourse);
        return;
      }

      // Aplicar cupón rápido
      const couponBtn = target.closest('[data-apply-coupon]');
      if (couponBtn) {
        const closeTarget = couponBtn.dataset.closeModal;
        if (closeTarget) closeModal(closeTarget);
        if (navigator.clipboard) {
          navigator.clipboard.writeText(couponBtn.dataset.applyCoupon).catch(() => {});
        }
        applyCoupon(couponBtn.dataset.applyCoupon, true);
        return;
      }

      // Cerrar modales
      const closeBtn = target.closest('[data-close-modal]');
      if (closeBtn) {
        closeModal(closeBtn.dataset.closeModal);
        return;
      }

      // Controles cantidad en Bolsa
      const qtyBtn = target.closest('[data-qty-delta]');
      if (qtyBtn) {
        updateQty(qtyBtn.dataset.itemId, Number(qtyBtn.dataset.qtyDelta));
        return;
      }

      const remBtn = target.closest('[data-remove-id]');
      if (remBtn) {
        removeItem(remBtn.dataset.removeId);
        return;
      }

      // Métodos de pago Flujo A
      const coPay = target.closest('[data-co-payment]');
      if (coPay) {
        state.coPaymentMethod = coPay.dataset.coPayment;
        updateFlujoACheckoutSummary();
        return;
      }

      // Métodos de pago Flujo B
      const cePay = target.closest('[data-ce-payment]');
      if (cePay) {
        state.cePaymentMethod = cePay.dataset.cePayment;
        updateFlujoBPaymentUI();
      }
    });

    // Botón agregar dentro del modal de detalle de producto
    document.getElementById('pdAddBtn')?.addEventListener('click', () => {
      const p = ALL_PRODUCTS.find((x) => x.id === state.activeProductDetailId);
      if (p) {
        addItemToCart({ id: p.id, brand: p.brand, title: p.name, price: p.price, meta: p.category });
        closeModal('productDetailModal');
      }
    });

    // Calculadora de Envíos
    document.getElementById('shippingCitySelect')?.addEventListener('change', (e) => {
      state.selectedCity = e.target.value;
      saveState();
      updateShippingCalculatorUI();
      renderCartUI();
    });

    document.getElementById('shippingAmountInput')?.addEventListener('input', (e) => {
      state.shippingSimAmount = Math.max(0, Number(e.target.value) || 0);
      updateShippingCalculatorUI();
    });

    document.getElementById('shippingAmountRange')?.addEventListener('input', (e) => {
      state.shippingSimAmount = Number(e.target.value) || 0;
      document.getElementById('shippingAmountInput').value = state.shippingSimAmount;
      updateShippingCalculatorUI();
    });

    document.getElementById('syncCartAmountBtn')?.addEventListener('click', () => {
      const totals = getCartTotals('Envío Nacional / Delivery');
      state.shippingSimAmount = totals.discountedSubtotal;
      updateShippingCalculatorUI();
      showToast(totals.subtotal > 0 ? `Sincronizado con tu bolsa: ${formatUSD(totals.discountedSubtotal)}` : 'Tu bolsa está vacía.');
    });

    document.getElementById('applyCityToCartBtn')?.addEventListener('click', () => {
      saveState();
      renderCartUI();
      showToast(`🚚 Ciudad aplicada: ${state.selectedCity}`);
      if (state.cart.length > 0) openCartDrawer();
    });

    // Controles dentro de la Bolsa
    document.getElementById('cartCitySelect')?.addEventListener('change', (e) => {
      state.selectedCity = e.target.value;
      saveState();
      updateShippingCalculatorUI();
      renderCartUI();
    });

    document.getElementById('applyCouponBtn')?.addEventListener('click', () => {
      applyCoupon(document.getElementById('couponInput')?.value || '', false);
    });

    document.getElementById('openCartBtn')?.addEventListener('click', openCartDrawer);
    document.getElementById('mobileOpenCartBtn')?.addEventListener('click', () => {
      document.getElementById('mobileNavPanel').hidden = true;
      openCartDrawer();
    });
    document.getElementById('closeCartBtn')?.addEventListener('click', closeCartDrawer);
    document.getElementById('cartBackdrop')?.addEventListener('click', closeCartDrawer);
    document.getElementById('proceedCheckoutBtn')?.addEventListener('click', openFlujoACheckout);

    // Guía Digital QR
    document.getElementById('openGuideModalBtn')?.addEventListener('click', () => openModal('guideModal'));

    // Cerrar modales al hacer clic fuera o Escape
    ['productDetailModal', 'checkoutModal', 'courseEnrollModal', 'guideModal'].forEach((id) => {
      document.getElementById(id)?.addEventListener('click', (e) => {
        if (e.target.id === id) closeModal(id);
      });
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        ['productDetailModal', 'checkoutModal', 'courseEnrollModal', 'guideModal'].forEach(closeModal);
        closeCartDrawer();
      }
    });

    // Flujo A: cambios de entrega y ciudad en Checkout Modal
    document.querySelectorAll('input[name="deliveryMode"]').forEach((r) => {
      r.addEventListener('change', syncDeliveryFieldsFlujoA);
    });

    document.getElementById('coCity')?.addEventListener('change', (e) => {
      state.selectedCity = e.target.value;
      saveState();
      updateShippingCalculatorUI();
      renderCartUI();
      updateFlujoACheckoutSummary();
    });

    // Previews de subida de comprobante (Flujo A y Flujo B)
    bindReceiptPreview('coReceiptFile', 'coUploadPlaceholder', 'coUploadPreview', 'coReceiptPreviewImg', 'coReceiptFileName');
    bindReceiptPreview('ceReceiptFile', 'ceUploadPlaceholder', 'ceUploadPreview', 'ceReceiptPreviewImg', 'ceReceiptFileName');

    // ENVÍO FLUJO A: POST /api/orders -> SQLite
    document.getElementById('checkoutForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const errBox = document.getElementById('checkoutErrorBanner');
      const btn = document.getElementById('submitOrderBtn');
      const showErr = (m) => {
        errBox.textContent = m;
        errBox.hidden = false;
        errBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      };
      errBox.hidden = true;

      const name = document.getElementById('coName').value.trim();
      const idDoc = document.getElementById('coIdDoc').value.trim();
      const email = document.getElementById('coEmail').value.trim();
      const phone = document.getElementById('coPhone').value.trim();
      const city = document.getElementById('coCity').value;
      const agency = state.deliveryMode === 'Retiro en Tienda' ? 'Retiro en Tienda' : document.getElementById('coAgency').value;
      const address = document.getElementById('coAddress').value.trim();
      const reference = document.getElementById('coReference').value.trim();
      const receipt = document.getElementById('coReceiptFile').files?.[0];

      if (!name || !idDoc || !email || !phone) return showErr('Completa nombre, cédula, correo y teléfono de contacto.');
      if (!address) return showErr('Indica la dirección exacta de entrega o sede de retiro.');
      if (!reference) return showErr('Ingresa el número de referencia de tu pago.');
      if (!receipt) return showErr('Debes subir la imagen del comprobante de pago (JPG, PNG o WEBP).');

      const fd = new FormData();
      fd.append('customer_name', name);
      fd.append('customer_id_doc', idDoc);
      fd.append('customer_email', email);
      fd.append('customer_phone', phone);
      fd.append('delivery_mode', state.deliveryMode);
      fd.append('delivery_city', city);
      fd.append('delivery_agency', agency);
      fd.append('delivery_address', address);
      fd.append('payment_method', state.coPaymentMethod);
      fd.append('payment_reference', reference);
      fd.append('coupon_code', state.couponCode || '');
      fd.append('items', JSON.stringify(state.cart));
      fd.append('receipt', receipt);

      btn.disabled = true;
      btn.textContent = 'Registrando orden...';
      try {
        const res = await fetch('/api/orders', { method: 'POST', body: fd });
        const data = await res.json();
        if (!res.ok || !data.ok) return showErr(data.error || 'No se pudo procesar la orden.');

        state.cart = [];
        state.couponCode = null;
        if (data.featured) {
          state.featuredProduct = data.featured;
          renderHeroFeaturedProduct();
        }
        saveState();
        renderCartUI();
        updateShippingCalculatorUI();

        e.target.reset();
        document.getElementById('coUploadPlaceholder').hidden = false;
        document.getElementById('coUploadPreview').hidden = true;

        const o = data.order;
        document.getElementById('checkoutForm').hidden = true;
        document.getElementById('orderConfirmationView').hidden = false;
        document.getElementById('confirmedOrderNumber').textContent = o.order_number;
        document.getElementById('confirmedOrderStatus').textContent = `Estado: ${o.status}`;
        document.getElementById('confirmedOrderDetails').innerHTML = `
          <div><strong>Cliente:</strong> ${escapeHtml(o.customer_name)} (${escapeHtml(o.customer_id_doc)})</div>
          <div><strong>Entrega:</strong> ${escapeHtml(o.delivery_mode)} — ${escapeHtml(o.delivery_city)}</div>
          <div><strong>Destino:</strong> ${escapeHtml(o.delivery_address)}</div>
          <div><strong>Pago:</strong> ${escapeHtml(o.payment_method)} · Ref. <code>${escapeHtml(o.payment_reference)}</code></div>
          <div><strong>Total pagado:</strong> <strong>${formatUSD(o.total_usd)}</strong> (Ref. ${formatBs(o.total_usd)})</div>
        `;
        showToast(`✓ Orden ${o.order_number} guardada en SQLite`);
      } catch (_) {
        showErr('Error de conexión con el servidor local.');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Confirmar Compra';
      }
    });

    // ENVÍO FLUJO B: POST /api/enrollments -> SQLite (descuenta 1 cupo)
    document.getElementById('courseEnrollForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const errBox = document.getElementById('ceErrorBanner');
      const btn = document.getElementById('submitCourseBtn');
      const showErr = (m) => {
        errBox.textContent = m;
        errBox.hidden = false;
        errBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      };
      errBox.hidden = true;

      const courseId = document.getElementById('ceCourseId').value;
      const name = document.getElementById('ceName').value.trim();
      const idDoc = document.getElementById('ceIdDoc').value.trim();
      const email = document.getElementById('ceEmail').value.trim();
      const phone = document.getElementById('cePhone').value.trim();
      const city = document.getElementById('ceCity').value.trim();
      const cohort = document.getElementById('ceCohort').value;
      const reference = document.getElementById('ceReference').value.trim();
      const receipt = document.getElementById('ceReceiptFile').files?.[0];

      if (!name || !idDoc || !email || !phone || !city || !cohort) {
        return showErr('Todos los datos de la alumna y la cohorte son obligatorios.');
      }
      if (!reference) return showErr('Ingresa el número de referencia de tu pago.');
      if (!receipt) return showErr('Debes subir la imagen del comprobante de pago (JPG, PNG o WEBP).');

      const fd = new FormData();
      fd.append('course_id', courseId);
      fd.append('student_name', name);
      fd.append('student_id_doc', idDoc);
      fd.append('student_email', email);
      fd.append('student_phone', phone);
      fd.append('student_city', city);
      fd.append('cohort_date', cohort);
      fd.append('payment_method', state.cePaymentMethod);
      fd.append('payment_reference', reference);
      fd.append('receipt', receipt);

      btn.disabled = true;
      btn.textContent = 'Confirmando cupo...';
      try {
        const res = await fetch('/api/enrollments', { method: 'POST', body: fd });
        const data = await res.json();
        if (!res.ok || !data.ok) return showErr(data.error || 'No se pudo completar la inscripción.');

        if (data.seats) {
          Object.keys(data.seats).forEach((cid) => {
            state.serverBookedSeats[cid] = Number(data.seats[cid].booked || 0);
          });
          renderCourses();
          renderHomePreviews();
        }

        e.target.reset();
        document.getElementById('ceUploadPlaceholder').hidden = false;
        document.getElementById('ceUploadPreview').hidden = true;

        const o = data.order;
        document.getElementById('courseEnrollForm').hidden = true;
        document.getElementById('courseConfirmationView').hidden = false;
        document.getElementById('confirmedCourseNumber').textContent = o.order_number;
        document.getElementById('confirmedCourseStatus').textContent = `Estado: ${o.status}`;
        document.getElementById('confirmedCourseDetails').innerHTML = `
          <div><strong>Alumna:</strong> ${escapeHtml(o.customer_name)} (${escapeHtml(o.customer_id_doc)})</div>
          <div><strong>Contacto:</strong> ${escapeHtml(o.customer_email)} · ${escapeHtml(o.customer_phone)}</div>
          <div><strong>Curso:</strong> ${escapeHtml(o.items?.[0]?.title || '')}</div>
          <div><strong>Detalle:</strong> ${escapeHtml(o.delivery_address)}</div>
          <div><strong>Pago:</strong> ${escapeHtml(o.payment_method)} · Ref. <code>${escapeHtml(o.payment_reference)}</code> · <strong>${formatUSD(o.total_usd)}</strong></div>
        `;
        showToast(`🎓 Matrícula ${o.order_number} confirmada (1 cupo descontado)`);
      } catch (_) {
        showErr('Error de conexión con el servidor local.');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Confirmar Inscripción';
      }
    });
  }

  async function loadExtraCatalog() {
    try {
      const res = await fetch('/catalog-extra.json');
      if (!res.ok) return;
      const data = await res.json();
      const extra = [...(data.skincareMakeup || []), ...(data.perfumeria || [])];
      if (extra.length) {
        ALL_PRODUCTS = [...MEDICUBE_PRODUCTS, ...EXTRA_BRAND_PRODUCTS, ...extra];
      }
    } catch (_) {
      // Continuar con el catálogo base si falla
    }
  }

  async function init() {
    loadCachedBcvRate();
    await loadExtraCatalog();
    loadPersistedState();
    populateBrandSelect();
    updateBcvRateBadges();
    renderHomePreviews();
    renderShopCatalog();
    renderKits();
    renderCourses();
    updateShippingCalculatorUI();
    renderCartUI();
    bindEvents();
    handleInitialRoute();
    renderHeroFeaturedProduct();
    syncSeatsFromServer();
    syncFeaturedFromServer();
    syncBcvRateFromApi();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
