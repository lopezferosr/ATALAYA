/**
 * Textos base originales por tipo de producto para el modo sin IA.
 *
 * Regla: hablan del uso, de cómo elegir y de cómo comprar. Nunca afirman materiales, certificaciones,
 * resultados ni opiniones, porque eso solo puede salir de los datos del producto o del dueño de la tienda.
 */

export type NicheId = 'calzado' | 'ropa' | 'cocina' | 'hogar' | 'belleza' | 'tecnologia' | 'mascotas' | 'deporte' | 'infantil' | 'joyeria' | 'viaje' | 'motor' | 'ambiente' | 'general';

interface TitleText {
  title: string;
  text: string;
}

export interface Niche {
  id: NicheId;
  /** Palabras (sin tildes) que delatan el tipo de producto en español o inglés. */
  match: RegExp;
  /** Nombre comercial genérico si el título de origen no sirve para una tienda en español. */
  noun: string;
  category: string;
  fontPair: string;
  mood: 'calido' | 'frio' | 'neutro' | 'vibrante';
  tagline: string;
  mission: string;
  hero: string;
  heroSubtitle: string;
  subtitle: string;
  description: string[];
  benefits: TitleText[];
  highlights: TitleText[];
  steps: { step: string; text: string }[];
  faq: { q: string; a: string }[];
  cross: TitleText[];
  story: string;
  audience: string;
  needs: string[];
  pains: string[];
  /** Un gancho por ángulo: problema, demostración, regalo, comparación. */
  hooks: [string, string, string, string];
  /** Tiene sentido vender varias unidades iguales a la misma persona. */
  packs: boolean;
}

export const NICHES: Niche[] = [
  {
    id: 'calzado',
    match: /\b(zapat\w*|calzado|deportivas|sneakers?|shoes?|runners?|botas?|botines|boots?|sandal\w*|chanclas|slippers?|loafers?|footwear|trainers)\b/g,
    noun: 'Zapatillas',
    category: 'Calzado',
    fontPair: 'geometrica',
    mood: 'calido',
    tagline: 'Para ir a pie a todas partes',
    mission: 'Ayudar a elegir bien un par de zapatos para el día a día, con información clara y sin complicaciones.',
    hero: 'Tu próximo par para todos los días',
    heroSubtitle: 'Para ir al trabajo, salir a pasear o hacer recados. Elige tu talla y póntelas con lo que ya tienes en el armario.',
    subtitle: 'Un par para diario que combina con casi todo',
    description: ['Hay días de oficina, de recados y de paseo largo. Este par está pensado para acompañarte en todos ellos sin que tengas que cambiarte.', 'Consulta las tallas disponibles, elige la tuya y recíbelas en casa. Si no aciertas con la talla, puedes devolverlas dentro del plazo.'],
    benefits: [
      { title: 'Del lunes al domingo', text: 'Un mismo par para la oficina, el paseo y el plan improvisado de la tarde.' },
      { title: 'Fáciles de combinar', text: 'Con vaqueros, con pantalón de vestir o con ropa cómoda. Tú pones el estilo.' },
      { title: 'Elige tu talla con calma', text: 'Mide tu pie en casa y compáralo con la talla que usas normalmente antes de pedir.' },
      { title: 'Pruébatelas en casa', text: 'Camina con ellas en interior y decide sin prisas dentro del plazo de devolución.' },
    ],
    highlights: [
      { title: 'Empieza el día con buen pie', text: 'Cuando el calzado encaja con tu ritmo, te olvidas de él. Ponte las zapatillas por la mañana y céntrate en lo que tienes por delante.' },
      { title: 'Un par, muchos planes', text: 'Una escapada de fin de semana, una tarde de compras o el camino al trabajo. Menos pares en la maleta y menos dudas frente al armario.' },
      { title: 'Acierta con la talla', text: 'Apoya el pie en un folio, marca el talón y el dedo más largo y mide la distancia. Es la forma más sencilla de elegir bien a la primera.' },
    ],
    steps: [
      { step: 'Mide tu pie', text: 'Hazlo por la tarde, de pie y con los calcetines que vayas a usar.' },
      { step: 'Pruébatelas en casa', text: 'Camina unos minutos en interior para comprobar que la talla es la tuya.' },
      { step: 'Cuídalas', text: 'Límpialas con regularidad y déjalas secar al aire, lejos de fuentes de calor.' },
    ],
    faq: [
      { q: '¿Cómo sé cuál es mi talla?', a: 'Mide tu pie desde el talón hasta el dedo más largo y compáralo con la talla que usas habitualmente. Si dudas entre dos, escríbenos antes de pedir.' },
      { q: '¿Y si no me quedan bien?', a: 'Puedes devolverlas dentro del plazo. Pruébatelas en interior para que lleguen en buen estado.' },
      { q: '¿Cómo las limpio?', a: 'Retira la suciedad con un paño suave y sigue las indicaciones de la etiqueta. Evita la secadora y el sol directo.' },
    ],
    cross: [
      { title: 'Calcetines invisibles', text: 'Para llevarlas sin que se vea el calcetín.' },
      { title: 'Kit de limpieza', text: 'Cepillo y limpiador para mantenerlas a punto.' },
      { title: 'Cordones de repuesto', text: 'Un cambio de color rápido y sencillo.' },
    ],
    story: 'Creemos que elegir zapatos debería ser fácil: buena información, tallas claras y tiempo para probarlos en casa. Por eso vendemos pocos modelos y te contamos lo que necesitas saber de cada uno.',
    audience: 'Personas de 25 a 50 años que caminan a diario y buscan un par versátil para trabajo y tiempo libre',
    needs: ['Un calzado que sirva para varias situaciones', 'Acertar con la talla sin ir a la tienda', 'Poder devolver sin problemas'],
    pains: ['Zapatos bonitos que acaban en el armario porque resultan incómodos', 'No saber qué talla pedir por internet', 'Necesitar un par distinto para cada plan'],
    hooks: ['¿Cuántos pares tienes que no te pones nunca?', 'Un día entero con el mismo par: esto es lo que hice', 'El regalo que sí se va a poner', 'Antes me cambiaba de zapatos tres veces al día'],
    packs: false,
  },
  {
    id: 'ropa',
    match: /\b(camiset\w*|sudader\w*|pantal\w*|vestid\w*|chaquet\w*|jersey\w*|abrigos?|leggings|ropa|calcetin\w*|t-?shirts?|shirts?|hoodies?|sweaters?|jackets?|dress(es)?|pants|jeans|socks?|apparel|clothing|gorras?|caps?|bufanda|scarf)\b/g,
    noun: 'Prenda básica',
    category: 'Moda',
    fontPair: 'editorial',
    mood: 'neutro',
    tagline: 'Básicos que siempre apetece ponerse',
    mission: 'Ayudar a tener un armario más sencillo, con prendas fáciles de elegir y de combinar.',
    hero: 'La prenda que vas a repetir',
    heroSubtitle: 'Fácil de combinar y lista para cualquier plan. Elige tu talla, tu color y olvídate de pensar qué ponerte.',
    subtitle: 'Un básico para combinar sin pensar',
    description: ['Un buen armario no necesita muchas prendas, sino las adecuadas. Esta es de las que sacas una y otra vez porque funciona con casi todo.', 'Elige talla y color, pruébatela en casa y decide con calma. Si no es para ti, la devuelves dentro del plazo.'],
    benefits: [
      { title: 'Combina con lo que ya tienes', text: 'Piensa en tres conjuntos de tu armario: seguramente encaja en todos.' },
      { title: 'Para capas o sola', text: 'Úsala como prenda principal o debajo de una chaqueta según el día.' },
      { title: 'Talla sin adivinar', text: 'Compara con una prenda tuya que te quede bien antes de elegir.' },
      { title: 'Decide en tu espejo', text: 'Pruébatela en casa, con tu ropa y tu luz, no en un probador.' },
    ],
    highlights: [
      { title: 'Menos dudas por la mañana', text: 'Cuando una prenda combina con todo, vestirse deja de ser una decisión. Ponla, sal y listo.' },
      { title: 'Del día a la noche', text: 'Con zapatillas para salir a pasear o con algo más arreglado para cenar. Cambia el resto y la prenda sigue funcionando.' },
      { title: 'Cómo acertar con la talla', text: 'Extiende sobre la cama una prenda que te guste cómo te queda, mide el ancho y el largo y compáralos.' },
    ],
    steps: [
      { step: 'Elige tu talla', text: 'Compara las medidas con una prenda que ya te quede bien.' },
      { step: 'Pruébala en casa', text: 'Combínala con dos o tres conjuntos antes de quitar la etiqueta.' },
      { step: 'Lávala con cuidado', text: 'Sigue la etiqueta, lava del revés y evita temperaturas altas.' },
    ],
    faq: [
      { q: '¿Qué talla elijo?', a: 'Elige tu talla habitual. Si dudas entre dos, piensa si la prefieres más ajustada o más suelta, o escríbenos y te ayudamos.' },
      { q: '¿Puedo devolverla si no me queda bien?', a: 'Sí, dentro del plazo de devolución, sin usar y con su etiqueta.' },
      { q: '¿Cómo la lavo?', a: 'Sigue siempre las indicaciones de la etiqueta. Como norma general, agua fría y secado al aire.' },
    ],
    cross: [
      { title: 'Otro color', text: 'Si te gusta cómo te queda, tener dos resuelve la semana.' },
      { title: 'Bolsa de lavado', text: 'Protege las prendas dentro de la lavadora.' },
      { title: 'Calcetines básicos', text: 'El complemento que siempre hace falta.' },
    ],
    story: 'Nos gustan los armarios pequeños y las prendas que se usan de verdad. Elegimos pocas, las explicamos bien y te dejamos tiempo para probarlas en casa.',
    audience: 'Personas de 20 a 45 años que prefieren pocas prendas versátiles a muchas de temporada',
    needs: ['Prendas fáciles de combinar', 'Información clara sobre tallas', 'Devoluciones sencillas'],
    pains: ['Un armario lleno y nada que ponerse', 'Tallas que cambian de una marca a otra', 'Compras por internet que no quedan como en la foto'],
    hooks: ['Tengo el armario lleno y nunca sé qué ponerme', 'Una prenda, cinco conjuntos', 'Si no sabes qué regalar, empieza por aquí', 'Dejé de comprar diez cosas y me quedé con una'],
    packs: true,
  },
  {
    id: 'motor',
    match: /\b(compresor\w*|inflador\w*|neumatic\w*|coches?|automovil\w*|motos?|motocicleta\w*|taladro\w*|destornillador\w*|herramient\w*|bricolaje|llave inglesa|tire|inflator|compressor|pump|car|vehicle|motorcycle|drill|screwdriver|tools?|wrench|dash ?cam|aspirador\w* de coche)\b/g,
    noun: 'Herramienta de mano',
    category: 'Coche y herramientas',
    fontPair: 'deportiva',
    mood: 'frio',
    tagline: 'A mano cuando lo necesitas',
    mission: 'Ofrecer herramientas prácticas, explicadas para quien no es profesional.',
    hero: 'Resuélvelo tú, sin complicarte',
    heroSubtitle: 'Para el maletero, el garaje o casa. Tenlo a mano y sal del paso cuando surja un imprevisto.',
    subtitle: 'Para el maletero, el garaje y casa',
    description: ['Los imprevistos no avisan. Tener la herramienta adecuada en el maletero o en el garaje te ahorra tiempo y llamadas.', 'Lee las instrucciones antes del primer uso y comprueba en las características que sirve para lo que necesitas.'],
    benefits: [
      { title: 'Siempre a mano', text: 'Guárdalo en el maletero o en el garaje y sabrás dónde está cuando haga falta.' },
      { title: 'Sin ser un experto', text: 'Pensado para tareas sencillas del día a día, siguiendo las instrucciones.' },
      { title: 'Un sitio para cada cosa', text: 'Comprueba las medidas y resérvale su hueco.' },
      { title: 'Te ayudamos a elegir', text: 'Dinos para qué lo quieres y te confirmamos si encaja.' },
    ],
    highlights: [
      { title: 'Mejor antes que tarde', text: 'Haz una prueba en casa el primer día. Cuando lo necesites de verdad, ya sabrás cómo funciona.' },
      { title: 'Del garaje al maletero', text: 'Úsalo en casa el fin de semana y llévalo contigo en los viajes largos.' },
      { title: 'Comprueba que es compatible', text: 'Mira en el manual de tu vehículo o de tu equipo los valores recomendados y compáralos con las características.' },
    ],
    steps: [
      { step: 'Lee el manual', text: 'Dedica cinco minutos a las instrucciones y las advertencias.' },
      { step: 'Haz una prueba', text: 'Úsalo por primera vez con calma, en un lugar seguro.' },
      { step: 'Guárdalo listo', text: 'Límpialo, revísalo y déjalo preparado para la próxima vez.' },
    ],
    faq: [
      { q: '¿Sirve para mi vehículo o mi equipo?', a: 'Compara las características con el manual de tu vehículo o equipo. Si tienes dudas, dinos el modelo antes de comprar.' },
      { q: '¿Necesito experiencia?', a: 'Para un uso normal basta con seguir las instrucciones del fabricante. Ante una avería seria, acude a un profesional.' },
      { q: '¿Tiene garantía?', a: 'Sí, la garantía legal de conformidad que corresponde a los productos nuevos.' },
    ],
    cross: [
      { title: 'Bolsa de transporte', text: 'Para llevarlo ordenado en el maletero.' },
      { title: 'Guantes de trabajo', text: 'Para no mancharte las manos.' },
      { title: 'Linterna', text: 'Para los imprevistos de noche.' },
    ],
    story: 'Creemos que una buena herramienta es la que entiendes y usas. Por eso explicamos cada una con palabras sencillas y te decimos qué comprobar antes de comprarla.',
    audience: 'Personas que conducen a diario o hacen pequeños arreglos en casa',
    needs: ['Resolver imprevistos sin esperar', 'Saber si es compatible', 'Instrucciones fáciles de seguir'],
    pains: ['Quedarse tirado por algo pequeño', 'Herramientas que no se sabe usar', 'Comprar algo que no sirve para tu modelo'],
    hooks: ['Esto me pilló a cien kilómetros de casa', 'Lo saco del maletero y lo pruebo', 'El regalo para quien acaba de estrenar coche', 'Antes llamaba a alguien. Ahora lo hago yo'],
    packs: false,
  },
  {
    id: 'ambiente',
    match: /\b(humidificador\w*|deshumidificador\w*|difusor\w*|ambientador\w*|purificador\w*|ventilador\w*|calefactor\w*|humidifiers?|dehumidifiers?|diffusers?|air purifiers?|fans?|heaters?)\b/g,
    noun: 'Aparato para el ambiente',
    category: 'Ambiente del hogar',
    fontPair: 'natural',
    mood: 'frio',
    tagline: 'Tu espacio, a tu gusto',
    mission: 'Ayudar a que cada habitación resulte más agradable, con aparatos sencillos y bien explicados.',
    hero: 'Tu rincón, un poco más agradable',
    heroSubtitle: 'Para la mesa de trabajo, el dormitorio o el salón. Colócalo, enciéndelo y sigue con lo tuyo.',
    subtitle: 'Para tu mesa, tu dormitorio o tu salón',
    description: ['Pasamos muchas horas en la misma habitación. Este aparato está pensado para acompañarte en ella, en tu mesa o en la mesilla.', 'Consulta el tamaño, la alimentación y el modo de uso en las características antes de elegir dónde lo vas a poner.'],
    benefits: [
      { title: 'Encuentra su sitio', text: 'En el escritorio, en la mesilla o en una balda del salón.' },
      { title: 'Fácil de empezar', text: 'Lee la guía rápida, enchúfalo y pruébalo el mismo día.' },
      { title: 'Parte de tu rutina', text: 'Enciéndelo al empezar a trabajar o antes de sentarte a leer.' },
      { title: 'Cuidado sencillo', text: 'Con una limpieza regular lo tendrás siempre listo.' },
    ],
    highlights: [
      { title: 'Haz tuya la habitación', text: 'Una luz suave, orden en la mesa y el ambiente que te gusta. Los detalles pequeños cambian cómo te sientes en un sitio.' },
      { title: 'De la mesa a la mesilla', text: 'Úsalo mientras trabajas y llévatelo al dormitorio por la noche. Comprueba antes dónde tienes el enchufe.' },
      { title: 'Elige bien el lugar', text: 'Ponlo sobre una superficie estable, lejos del borde y de otros aparatos eléctricos. Revisa las medidas antes de comprar.' },
    ],
    steps: [
      { step: 'Colócalo', text: 'Sobre una superficie plana y estable, con espacio alrededor.' },
      { step: 'Enciéndelo', text: 'Sigue la guía del fabricante para prepararlo y conectarlo.' },
      { step: 'Límpialo', text: 'Desenchúfalo y límpialo con regularidad, según las instrucciones.' },
    ],
    faq: [
      { q: '¿Para qué tamaño de habitación sirve?', a: 'Depende del modelo. Consulta las características o dinos los metros de tu habitación y te orientamos.' },
      { q: '¿Cómo se alimenta?', a: 'Lo indicamos en las características. Si necesitas un enchufe o un adaptador concreto, pregúntanos antes de comprar.' },
      { q: '¿Cada cuánto hay que limpiarlo?', a: 'Sigue la frecuencia que indica el fabricante y desenchúfalo siempre antes.' },
    ],
    cross: [
      { title: 'Adaptador de corriente', text: 'Para tenerlo siempre conectado.' },
      { title: 'Kit de limpieza', text: 'Para el mantenimiento habitual.' },
      { title: 'Lámpara de mesa', text: 'El complemento para tu rincón.' },
    ],
    story: 'Una habitación agradable se nota al entrar. Buscamos aparatos sencillos para conseguirlo y te contamos cómo funcionan, sin prometer lo que no hemos comprobado.',
    audience: 'Personas que trabajan o descansan muchas horas en casa y cuidan su espacio',
    needs: ['Un ambiente agradable en casa', 'Un aparato fácil de usar y de limpiar', 'Saber si encaja en su habitación'],
    pains: ['Habitaciones en las que cuesta estar a gusto', 'Aparatos complicados de limpiar', 'No saber qué tamaño elegir'],
    hooks: ['¿Cuántas horas pasas al día en esta mesa?', 'Lo saco de la caja y lo enciendo', 'El regalo para quien trabaja en casa', 'Así estaba mi mesa y así está ahora'],
    packs: true,
  },
  {
    id: 'mascotas',
    match: /\b(perr\w*|gat(o|a|os|as|ito|itos)|mascotas?|dogs?|cats?|pets?|pupp(y|ies)|kitten|collar para|correa|leash)\b/g,
    noun: 'Accesorio para tu mascota',
    category: 'Mascotas',
    fontPair: 'amable',
    mood: 'calido',
    tagline: 'Más tiempo bueno juntos',
    mission: 'Hacer más sencillo el día a día de quienes conviven con perros y gatos.',
    hero: 'Para quien te espera en la puerta',
    heroSubtitle: 'Un detalle para su rutina y para la tuya. Elige el tamaño que le va y empezad a usarlo el mismo día.',
    subtitle: 'Pensado para su rutina y para la tuya',
    description: ['Los mejores momentos con tu mascota son los de cada día: el paseo, la comida, la siesta y el juego. Este accesorio está pensado para formar parte de ellos.', 'Revisa el tamaño antes de pedir, preséntaselo con calma y deja que se acostumbre a su ritmo.'],
    benefits: [
      { title: 'Parte de vuestra rutina', text: 'Fácil de incorporar a lo que ya hacéis juntos cada día.' },
      { title: 'A su ritmo', text: 'Preséntaselo poco a poco y deja que lo explore sin prisas.' },
      { title: 'Elige bien el tamaño', text: 'Mide a tu mascota antes de pedir para acertar a la primera.' },
      { title: 'Resolvemos tus dudas', text: 'Cuéntanos cómo es tu mascota y te ayudamos a decidir.' },
    ],
    highlights: [
      { title: 'Los pequeños momentos cuentan', text: 'Cinco minutos de juego o un paseo sin prisas también son cuidar. Tenerlo todo a mano ayuda a que pasen más a menudo.' },
      { title: 'Preséntaselo con calma', text: 'Déjalo cerca de su sitio, prémiale cuando se acerque y no le fuerces. La mayoría se acostumbra mejor así.' },
      { title: 'Mide antes de elegir', text: 'Una cinta métrica y dos minutos bastan. Anota el contorno y el largo y compáralos con la talla.' },
    ],
    steps: [
      { step: 'Mide a tu mascota', text: 'Anota contorno, largo y peso antes de elegir tamaño.' },
      { step: 'Preséntaselo', text: 'Deja que lo huela y prémiale cuando interactúe con él.' },
      { step: 'Supervisa y limpia', text: 'Vigila los primeros usos y revisa su estado con regularidad.' },
    ],
    faq: [
      { q: '¿Sirve para mi mascota?', a: 'Depende de su tamaño y sus costumbres. Escríbenos con su raza, peso y edad y te orientamos.' },
      { q: '¿Y si no le gusta?', a: 'Dale unos días para acostumbrarse. Si no funciona, puedes devolverlo dentro del plazo.' },
      { q: '¿Puedo dejarle a solas con él?', a: 'Supervisa siempre los primeros usos y retíralo si ves que está dañado.' },
    ],
    cross: [
      { title: 'Premios', text: 'Para reforzar los primeros usos.' },
      { title: 'Manta lavable', text: 'Su rincón favorito, siempre limpio.' },
      { title: 'Juguete interactivo', text: 'Para los días de lluvia.' },
    ],
    story: 'Convivir con un animal cambia la casa, los horarios y las prioridades. Queremos ofrecer cosas útiles para ese día a día y explicarlas con honestidad.',
    audience: 'Personas que conviven con perro o gato y lo tratan como parte de la familia',
    needs: ['Accesorios adecuados a su tamaño', 'Comodidad en la rutina diaria', 'Saber qué esperar antes de comprar'],
    pains: ['Comprar cosas que luego ignora', 'No acertar con el tamaño', 'Falta de información sobre el uso'],
    hooks: ['¿A tu perro también le compras cosas que no usa?', 'Su reacción la primera vez', 'El regalo para quien quiere más a su perro que a ti', 'Así era nuestra rutina antes y así es ahora'],
    packs: true,
  },
  {
    id: 'infantil',
    match: /\b(bebes?|nin(o|a|os|as)|infantil\w*|juguetes?|baby|babies|kids?|children|toys?|toddler|montessori|chupete|peluche|plush)\b/g,
    noun: 'Juego infantil',
    category: 'Infantil',
    fontPair: 'amable',
    mood: 'vibrante',
    tagline: 'Jugar también es crecer',
    mission: 'Ayudar a las familias a elegir con calma y con información clara.',
    hero: 'Ratos de juego que se recuerdan',
    heroSubtitle: 'Para jugar en casa, en familia o por su cuenta. Consulta la edad recomendada y elige con tranquilidad.',
    subtitle: 'Para disfrutar en familia',
    description: ['Un rato de juego sin pantallas vale mucho. Este producto está pensado para acompañar esos momentos en casa.', 'Revisa la edad recomendada por el fabricante y acompaña siempre los primeros usos.'],
    benefits: [
      { title: 'Juego compartido', text: 'Una buena excusa para sentarse en el suelo y jugar juntos.' },
      { title: 'A su manera', text: 'Deja que explore y encuentre su propia forma de usarlo.' },
      { title: 'Fácil de regalar', text: 'Una idea para cumpleaños, visitas y ocasiones especiales.' },
      { title: 'Te ayudamos a elegir', text: 'Dinos su edad y sus gustos y te orientamos.' },
    ],
    highlights: [
      { title: 'Tiempo sin prisas', text: 'No hace falta un plan. Diez minutos de juego compartido pueden cambiar la tarde.' },
      { title: 'Un regalo con intención', text: 'Regalar algo para jugar es regalar tiempo juntos. Añade una nota y listo.' },
      { title: 'Con tranquilidad', text: 'Revisa siempre la edad recomendada y las advertencias del fabricante, y acompaña los primeros usos.' },
    ],
    steps: [
      { step: 'Revisa la edad', text: 'Comprueba la recomendación y las advertencias del fabricante.' },
      { step: 'Descubridlo juntos', text: 'Abridlo y probadlo en familia la primera vez.' },
      { step: 'Guárdalo a mano', text: 'Si está a la vista, jugará más con él.' },
    ],
    faq: [
      { q: '¿Para qué edad es?', a: 'Sigue la edad recomendada por el fabricante. Si tienes dudas, escríbenos antes de comprar.' },
      { q: '¿Puedo enviarlo como regalo?', a: 'Sí, indica en el pedido la dirección de quien lo recibe.' },
      { q: '¿Cómo se limpia?', a: 'Con un paño húmedo, salvo que la etiqueta indique otra cosa.' },
    ],
    cross: [
      { title: 'Caja de almacenaje', text: 'Para recoger sin discusiones.' },
      { title: 'Cuento ilustrado', text: 'El complemento para antes de dormir.' },
      { title: 'Alfombra de juego', text: 'Un rincón propio para jugar.' },
    ],
    story: 'Las mejores tardes suelen ser las menos planificadas. Elegimos productos que invitan a jugar y te contamos lo que necesitas saber antes de comprarlos.',
    audience: 'Familias con hijos pequeños y personas que buscan un regalo infantil',
    needs: ['Saber para qué edad es', 'Alternativas a las pantallas', 'Un regalo con el que acertar'],
    pains: ['Juguetes que se olvidan en dos días', 'No saber qué regalar', 'Poca información sobre la edad adecuada'],
    hooks: ['¿Cuánto dura un juguete nuevo en tu casa?', 'Lo sacamos de la caja y pasó esto', 'El regalo para quien ya tiene de todo', 'Una tarde sin tablet: qué hicimos'],
    packs: true,
  },
  {
    id: 'belleza',
    match: /\b(crema\w*|serum|suero|maquillaj\w*|labial\w*|champu|cosmetic\w*|belleza|facial\w*|piel|pelo|cabello|makeup|skincare|skin|beauty|lipstick|shampoo|hair|cream|perfume|fragrance|aceite esencial)\b/g,
    noun: 'Cuidado diario',
    category: 'Belleza y cuidado personal',
    fontPair: 'elegante',
    mood: 'calido',
    tagline: 'Tu momento, cada día',
    mission: 'Ayudar a crear rutinas de cuidado sencillas, con información honesta y sin promesas exageradas.',
    hero: 'Un momento para ti, cada día',
    heroSubtitle: 'Un gesto sencillo para añadir a tu rutina de cuidado. Sin pasos de más y sin promesas exageradas.',
    subtitle: 'Un paso sencillo en tu rutina',
    description: ['Cuidarse no tiene por qué llevar una hora. Bastan unos minutos y una rutina que te apetezca repetir.', 'Lee los ingredientes y las indicaciones antes de usarlo y haz una prueba en una zona pequeña si tienes la piel sensible.'],
    benefits: [
      { title: 'Encaja en tu rutina', text: 'Añádelo por la mañana o por la noche, cuando mejor te venga.' },
      { title: 'Sin complicaciones', text: 'Un gesto sencillo que no te obliga a cambiar todo lo demás.' },
      { title: 'Un rato para ti', text: 'Convierte unos minutos del día en una pausa agradable.' },
      { title: 'Información clara', text: 'Consulta ingredientes y modo de uso antes de decidir.' },
    ],
    highlights: [
      { title: 'La constancia gana', text: 'La mejor rutina es la que repites. Mantenla corta, tenla a mano y hazla tuya.' },
      { title: 'Lee antes de aplicar', text: 'Revisa la lista de ingredientes y prueba primero en una zona pequeña. Es la forma más sensata de empezar con algo nuevo.' },
      { title: 'Un buen detalle', text: 'Para una amiga, para tu madre o para ti. Un regalo pequeño que se usa de verdad.' },
    ],
    steps: [
      { step: 'Prepara', text: 'Empieza con la zona limpia y seca.' },
      { step: 'Aplica', text: 'Sigue la cantidad y la frecuencia que indica el envase.' },
      { step: 'Repite', text: 'Incorpóralo a tu rutina y observa cómo te sienta.' },
    ],
    faq: [
      { q: '¿Es adecuado para piel sensible?', a: 'Consulta los ingredientes y haz una prueba en una zona pequeña 24 horas antes. Ante cualquier duda, pregunta a un profesional.' },
      { q: '¿Cuándo lo uso?', a: 'Sigue las indicaciones del envase y añádelo al momento del día que mejor encaje contigo.' },
      { q: '¿Puedo devolverlo abierto?', a: 'Por higiene, los productos precintados que se han abierto pueden no admitir devolución. Escríbenos si tienes dudas.' },
    ],
    cross: [
      { title: 'Neceser', text: 'Para llevar tu rutina de viaje.' },
      { title: 'Toalla facial', text: 'Suave y solo para la cara.' },
      { title: 'Espejo de aumento', text: 'Para verlo todo con detalle.' },
    ],
    story: 'Nos cansamos de los envases con promesas imposibles. Preferimos contarte qué es cada producto, cómo se usa y dejar que decidas tú.',
    audience: 'Personas que quieren una rutina de cuidado sencilla y desconfían de las promesas exageradas',
    needs: ['Rutinas cortas', 'Conocer los ingredientes', 'Confianza en quien vende'],
    pains: ['Estanterías llenas de productos a medio usar', 'Promesas que no se cumplen', 'No saber en qué orden aplicar cada cosa'],
    hooks: ['Tengo ocho botes y uso dos', 'Mi rutina de noche en tres minutos', 'Un regalo pequeño que sí se usa', 'Pasé de diez pasos a tres'],
    packs: true,
  },
  {
    id: 'cocina',
    match: /\b(cocina|botellas?|termos?|tazas?|cuchill\w*|sarten\w*|olla|cafe|cafetera|vasos?|tupper|kitchen|bottles?|mugs?|tumblers?|knife|knives|pan|coffee|cup|flask|cookware|lunch ?box)\b/g,
    noun: 'Básico de cocina',
    category: 'Cocina y mesa',
    fontPair: 'geometrica',
    mood: 'frio',
    tagline: 'Lo que usas todos los días, bien elegido',
    mission: 'Ayudar a tener en la cocina menos cosas y más útiles.',
    hero: 'El básico que usarás a diario',
    heroSubtitle: 'Para casa, para la oficina o para llevar. De esas cosas que siempre están a mano porque se usan de verdad.',
    subtitle: 'Un básico para casa y para llevar',
    description: ['En la cocina, lo mejor es lo que se usa a diario. Este básico está pensado para quedarse en la encimera, no en el fondo del armario.', 'Consulta las medidas y las características, elige tu opción y empieza a usarlo el mismo día.'],
    benefits: [
      { title: 'Siempre a mano', text: 'Tan sencillo que acaba formando parte de tu rutina.' },
      { title: 'Dentro y fuera de casa', text: 'Para el desayuno, la oficina o el fin de semana.' },
      { title: 'Ocupa lo justo', text: 'Revisa las medidas y resérvale su sitio en la cocina.' },
      { title: 'Buen regalo', text: 'Práctico para una casa nueva o para quien disfruta cocinando.' },
    ],
    highlights: [
      { title: 'Menos trastos, más uso', text: 'Una cocina cómoda no es la que tiene de todo, sino la que tiene lo que usas. Empieza por lo que tocas cada día.' },
      { title: 'De la encimera a la mochila', text: 'Prepáralo por la mañana y llévatelo. Lo que ya tienes listo es lo que acabas usando.' },
      { title: 'Cuídalo y te durará más', text: 'Lávalo poco después de usarlo, sécalo bien y guárdalo abierto. Tres gestos sencillos que marcan la diferencia.' },
    ],
    steps: [
      { step: 'Lávalo antes de estrenar', text: 'Agua templada, jabón suave y un buen aclarado.' },
      { step: 'Úsalo a diario', text: 'Déjalo a la vista para incorporarlo a tu rutina.' },
      { step: 'Limpia y seca', text: 'Sécalo bien antes de guardarlo para conservarlo mejor.' },
    ],
    faq: [
      { q: '¿Se puede meter en el lavavajillas?', a: 'Sigue la indicación del fabricante. Si no lo especifica, lávalo a mano con agua templada y jabón.' },
      { q: '¿Qué medidas tiene?', a: 'Las encontrarás en el apartado de características. Si te falta algún dato, escríbenos.' },
      { q: '¿Sirve para regalo?', a: 'Sí. Indica en el pedido la dirección de quien lo recibe.' },
    ],
    cross: [
      { title: 'Cepillo de limpieza', text: 'Para llegar a todos los rincones.' },
      { title: 'Paños de cocina', text: 'Para secar y guardar al momento.' },
      { title: 'Funda de transporte', text: 'Para llevarlo sin golpes.' },
    ],
    story: 'Nos gustan las cosas sencillas que se usan mucho. Elegimos básicos para la cocina y te contamos lo importante: para qué sirven, cómo se cuidan y cuánto cuestan.',
    audience: 'Personas que cocinan o comen fuera a diario y prefieren pocas cosas útiles',
    needs: ['Utensilios prácticos para cada día', 'Saber medidas y cuidados', 'Algo que sirva en casa y fuera'],
    pains: ['Cajones llenos de cosas que no se usan', 'Productos incómodos de limpiar', 'Comprar sin conocer las medidas'],
    hooks: ['Abre el cajón: ¿cuántas cosas no usas nunca?', 'Un día entero usándolo: de la cocina a la oficina', 'El regalo práctico para una casa nueva', 'Quité cinco cosas de la cocina y dejé una'],
    packs: true,
  },
  {
    id: 'tecnologia',
    match: /\b(auricular\w*|cargador\w*|cables?|movil|smartphone|bluetooth|altavo\w*|teclado|raton|tablet|camara|headphones?|earbuds?|charger|speaker|keyboard|mouse|phone|wireless|smartwatch|gadget|electronic\w*|projector|proyector)\b/g,
    noun: 'Accesorio tecnológico',
    category: 'Tecnología',
    fontPair: 'moderna',
    mood: 'frio',
    tagline: 'Tecnología que no estorba',
    mission: 'Explicar la tecnología con palabras sencillas y vender solo lo que resulta útil.',
    hero: 'Tecnología sencilla para tu día a día',
    heroSubtitle: 'Conéctalo, úsalo y sigue con lo tuyo. Comprueba la compatibilidad y empieza en unos minutos.',
    subtitle: 'Listo para usar en tu día a día',
    description: ['La buena tecnología se nota poco: la enciendes, funciona y sigues con lo tuyo. Este accesorio está pensado para eso.', 'Antes de comprar, comprueba en las características que es compatible con tus dispositivos. Si no lo tienes claro, pregúntanos.'],
    benefits: [
      { title: 'Empieza en minutos', text: 'Sácalo de la caja, sigue la guía rápida y úsalo.' },
      { title: 'En casa y en la oficina', text: 'Un accesorio para tu mesa que también puedes llevarte.' },
      { title: 'Compatibilidad a la vista', text: 'Revisa las características y confirma que encaja con tus dispositivos.' },
      { title: 'Ayuda en español', text: 'Si te atascas con la configuración, escríbenos.' },
    ],
    highlights: [
      { title: 'Menos cables, menos líos', text: 'Una mesa ordenada ayuda a concentrarse. Quédate con lo que usas y guarda lo demás.' },
      { title: 'Contigo a todas partes', text: 'En la mochila, en la mesa del café o en el sofá. Tenlo cerca y úsalo cuando haga falta.' },
      { title: 'Comprueba antes de comprar', text: 'Mira el tipo de conexión y la versión de tu dispositivo. Dos minutos de comprobación ahorran una devolución.' },
    ],
    steps: [
      { step: 'Comprueba la compatibilidad', text: 'Revisa la conexión y el sistema de tu dispositivo.' },
      { step: 'Conéctalo', text: 'Sigue la guía rápida incluida por el fabricante.' },
      { step: 'Mantenlo a punto', text: 'Límpialo con un paño seco y evita la humedad.' },
    ],
    faq: [
      { q: '¿Es compatible con mi dispositivo?', a: 'Consulta las características. Si no lo ves claro, dinos el modelo de tu dispositivo y te lo confirmamos.' },
      { q: '¿Tiene garantía?', a: 'Sí, la garantía legal de conformidad que corresponde a los productos nuevos.' },
      { q: '¿Y si no consigo configurarlo?', a: 'Escríbenos con una captura o una foto y te ayudamos paso a paso.' },
    ],
    cross: [
      { title: 'Funda de transporte', text: 'Para llevarlo protegido.' },
      { title: 'Cable de repuesto', text: 'Uno en casa y otro en la mochila.' },
      { title: 'Organizador de cables', text: 'Tu mesa, por fin despejada.' },
    ],
    story: 'La tecnología debería ahorrar tiempo, no quitarlo. Por eso explicamos cada producto con palabras normales y te ayudamos si algo no funciona.',
    audience: 'Personas que trabajan o estudian con dispositivos a diario y quieren soluciones sencillas',
    needs: ['Compatibilidad clara', 'Configuración rápida', 'Soporte en español'],
    pains: ['Accesorios que no son compatibles', 'Manuales imposibles de entender', 'Mesas llenas de cables'],
    hooks: ['¿Cuántos cables hay ahora en tu mesa?', 'De la caja a funcionando, sin cortes', 'El regalo para quien siempre se queda sin batería', 'Mi mesa antes y después'],
    packs: true,
  },
  {
    id: 'deporte',
    match: /\b(deport\w*|gimnasio|fitness|yoga|pesas?|mancuern\w*|esterilla|entrenamiento|correr|ciclis\w*|bici\w*|gym|workout|dumbbells?|training|sport\w*|cycling|resistance band|bandas elasticas|pilates)\b/g,
    noun: 'Equipo de entrenamiento',
    category: 'Deporte',
    fontPair: 'deportiva',
    mood: 'vibrante',
    tagline: 'Empieza hoy, sigue mañana',
    mission: 'Quitar excusas para moverse, con material sencillo y consejos claros.',
    hero: 'Muévete donde y cuando quieras',
    heroSubtitle: 'Para entrenar en casa, en el parque o en el gimnasio. Empieza con diez minutos y sube a tu ritmo.',
    subtitle: 'Para entrenar a tu ritmo',
    description: ['No hace falta un gimnasio entero para moverse. Hace falta algo sencillo, un hueco en el día y ganas de repetir.', 'Empieza con sesiones cortas, cuida la técnica y aumenta poco a poco. Si tienes alguna lesión, consulta antes con un profesional.'],
    benefits: [
      { title: 'Entrena donde quieras', text: 'En casa, en el parque o de viaje. Tú decides el sitio.' },
      { title: 'Sesiones cortas', text: 'Diez minutos bien aprovechados cuentan más que ninguno.' },
      { title: 'Avanza a tu ritmo', text: 'Empieza suave y sube la dificultad cuando te sientas cómodo.' },
      { title: 'Siempre a mano', text: 'Si lo tienes a la vista, es más fácil empezar.' },
    ],
    highlights: [
      { title: 'El primer paso es el que cuesta', text: 'Deja el material preparado la noche antes. Por la mañana solo tendrás que empezar.' },
      { title: 'Tu salón también vale', text: 'Dos metros cuadrados, buena ventilación y tu música. No necesitas más para una sesión corta.' },
      { title: 'Constancia antes que intensidad', text: 'Tres sesiones suaves a la semana son mejor comienzo que una muy dura. Escucha a tu cuerpo y descansa.' },
    ],
    steps: [
      { step: 'Calienta', text: 'Dedica unos minutos a mover articulaciones y subir pulsaciones.' },
      { step: 'Entrena con técnica', text: 'Prioriza hacer bien el movimiento antes que la cantidad.' },
      { step: 'Limpia y guarda', text: 'Pasa un paño después de usarlo y guárdalo seco.' },
    ],
    faq: [
      { q: '¿Sirve si estoy empezando?', a: 'Sí, empieza con sesiones cortas y sin forzar. Si tienes una lesión, consulta antes con un profesional.' },
      { q: '¿Cuánto espacio necesito?', a: 'Suele bastar con el espacio para estirar brazos y piernas. Consulta las medidas en las características.' },
      { q: '¿Cómo lo limpio?', a: 'Con un paño húmedo después de cada uso. Déjalo secar antes de guardarlo.' },
    ],
    cross: [
      { title: 'Toalla de entrenamiento', text: 'Ligera y fácil de lavar.' },
      { title: 'Bolsa de transporte', text: 'Para llevarlo al parque o al gimnasio.' },
      { title: 'Botella de agua', text: 'Para no parar a mitad de la sesión.' },
    ],
    story: 'Moverse un poco cada día es más realista que cambiar de vida un lunes. Vendemos material sencillo para que empezar sea fácil y repetir, también.',
    audience: 'Personas de 25 a 50 años que quieren entrenar en casa con poco tiempo',
    needs: ['Entrenar sin desplazarse', 'Material sencillo de usar y guardar', 'Orientación para empezar'],
    pains: ['Falta de tiempo para ir al gimnasio', 'Material voluminoso que acaba de perchero', 'No saber por dónde empezar'],
    hooks: ['Tengo diez minutos y cero excusas', 'Una rutina completa en dos metros cuadrados', 'El regalo para quien dice «empiezo el lunes»', 'Pagaba el gimnasio y no iba'],
    packs: true,
  },
  {
    id: 'joyeria',
    match: /\b(joya\w*|joyeria|anillos?|collar|pulser\w*|pendientes|reloj\w*|jewel\w*|rings?|necklaces?|bracelets?|earrings?|watch(es)?)\b/g,
    noun: 'Accesorio de estilo',
    category: 'Joyería y accesorios',
    fontPair: 'elegante',
    mood: 'neutro',
    tagline: 'Pequeños detalles, mucho tuyo',
    mission: 'Ofrecer detalles que se llevan a diario y se regalan con intención.',
    hero: 'El detalle que completa tu día',
    heroSubtitle: 'Para llevar a diario o para regalar en una fecha importante. Discreto cuando quieres y protagonista cuando toca.',
    subtitle: 'Para llevar a diario o para regalar',
    description: ['Hay detalles que cambian un conjunto entero. Este es de los que te pones por la mañana y te acompaña hasta la noche.', 'Consulta los materiales y las medidas en las características. Si es para regalo, escríbenos y te ayudamos a elegir.'],
    benefits: [
      { title: 'Para cada día', text: 'Llévalo solo o combínalo con lo que ya usas.' },
      { title: 'Un regalo con sentido', text: 'Para un aniversario, un agradecimiento o porque sí.' },
      { title: 'Fácil de combinar', text: 'Funciona con ropa informal y con algo más arreglado.' },
      { title: 'Consulta antes de elegir', text: 'Te ayudamos con medidas y materiales si tienes dudas.' },
    ],
    highlights: [
      { title: 'Lo pequeño se nota', text: 'Una camisa blanca, unos vaqueros y el detalle adecuado. A veces no hace falta nada más.' },
      { title: 'Regalar sin fallar', text: 'Piensa en lo que ya lleva puesto: colores, tamaño y estilo. Es la mejor pista para acertar.' },
      { title: 'Cómo conservarlo', text: 'Quítatelo antes de la ducha, evita el contacto con perfumes y guárdalo en su bolsa.' },
    ],
    steps: [
      { step: 'Elige medida', text: 'Compara con una pieza que ya uses.' },
      { step: 'Combínalo', text: 'Solo o con otras piezas del mismo tono.' },
      { step: 'Guárdalo aparte', text: 'En su bolsa o caja, para evitar roces.' },
    ],
    faq: [
      { q: '¿De qué material es?', a: 'Lo indicamos en las características. Si tienes alergia a algún metal, pregúntanos antes de comprar.' },
      { q: '¿Puedo mojarlo?', a: 'Es mejor evitarlo. Quítatelo para ducharte, nadar o hacer deporte.' },
      { q: '¿Llega listo para regalar?', a: 'Escríbenos antes de pedir y te contamos cómo se envía.' },
    ],
    cross: [
      { title: 'Joyero de viaje', text: 'Para llevar tus piezas sin enredos.' },
      { title: 'Paño de limpieza', text: 'Para recuperar el brillo en segundos.' },
      { title: 'Pieza a juego', text: 'Para completar el conjunto.' },
    ],
    story: 'Un buen detalle dice mucho con poco. Seleccionamos piezas para llevar a diario y te contamos con claridad de qué están hechas.',
    audience: 'Personas que buscan un accesorio diario o un regalo personal',
    needs: ['Conocer los materiales', 'Acertar con un regalo', 'Piezas fáciles de combinar'],
    pains: ['Piezas que no se corresponden con la foto', 'Dudas sobre materiales', 'No saber qué regalar'],
    hooks: ['El detalle que faltaba en este conjunto', 'Tres formas de llevarlo', 'Si es su cumpleaños, mira esto', 'Lo mismo de siempre, con un cambio'],
    packs: false,
  },
  {
    id: 'viaje',
    match: /\b(mochila\w*|maleta\w*|viaj\w*|bolsos?|cartera|neceser|backpacks?|bags?|luggage|suitcase|travel|wallet|tote|camping|tienda de campana|hiking)\b/g,
    noun: 'Bolsa para cada día',
    category: 'Bolsos y viaje',
    fontPair: 'moderna',
    mood: 'neutro',
    tagline: 'Todo en su sitio, estés donde estés',
    mission: 'Ayudar a llevar lo necesario con orden y sin cargar de más.',
    hero: 'Llévalo todo en su sitio',
    heroSubtitle: 'Para el trabajo, la escapada o el fin de semana. Mete lo importante, ciérralo y sal.',
    subtitle: 'Para el trabajo y para las escapadas',
    description: ['Salir de casa debería ser fácil: coger tus cosas y marcharte. Este accesorio está pensado para tener lo importante en su sitio.', 'Consulta las medidas antes de comprar, sobre todo si viajas en avión, porque cada compañía tiene sus límites.'],
    benefits: [
      { title: 'Cada cosa en su lugar', text: 'Encuentra las llaves, el cargador y la cartera a la primera.' },
      { title: 'Del trabajo al viaje', text: 'Sirve para la rutina de lunes a viernes y para escaparte el sábado.' },
      { title: 'Medidas claras', text: 'Compruébalas en las características antes de hacer la maleta.' },
      { title: 'Listo para salir', text: 'Déjalo preparado y olvídate de las prisas de última hora.' },
    ],
    highlights: [
      { title: 'Ordena una vez, viaja tranquilo', text: 'Agrupa por uso: tecnología, aseo y documentos. Sabrás dónde está todo sin vaciarlo entero.' },
      { title: 'Lo justo para dos días', text: 'Una muda, un neceser y algo para leer. Viajar ligero también es una forma de descansar.' },
      { title: 'Antes de volar', text: 'Mide el conjunto cerrado y compáralo con los límites de tu compañía. Cambian de una a otra.' },
    ],
    steps: [
      { step: 'Haz una lista', text: 'Anota lo imprescindible y deja fuera los «por si acaso».' },
      { step: 'Reparte el peso', text: 'Lo más pesado, abajo y cerca de la espalda.' },
      { step: 'Guárdalo vacío', text: 'Límpialo y guárdalo aireado entre viaje y viaje.' },
    ],
    faq: [
      { q: '¿Vale como equipaje de mano?', a: 'Depende de la compañía. Compara las medidas de las características con sus límites antes de viajar.' },
      { q: '¿Cabe un portátil?', a: 'Consulta las medidas interiores. Si nos dices el modelo, te lo confirmamos.' },
      { q: '¿Cómo se limpia?', a: 'Con un paño húmedo y jabón suave, salvo que la etiqueta indique otra cosa.' },
    ],
    cross: [
      { title: 'Organizadores de maleta', text: 'Para separar ropa y accesorios.' },
      { title: 'Candado', text: 'Un extra para tus trayectos.' },
      { title: 'Etiqueta de equipaje', text: 'Para reconocerlo enseguida.' },
    ],
    story: 'Viajar ligero empieza mucho antes de salir. Elegimos accesorios que ayudan a llevar lo justo y te damos las medidas claras para que no haya sorpresas.',
    audience: 'Personas que se desplazan a diario y hacen escapadas cortas',
    needs: ['Orden al llevar sus cosas', 'Medidas fiables', 'Un accesorio para trabajo y ocio'],
    pains: ['Buscar las llaves durante cinco minutos', 'Sorpresas con las medidas en el aeropuerto', 'Cargar con más de lo necesario'],
    hooks: ['¿Cuánto tardas en encontrar las llaves?', 'Hago la maleta en dos minutos', 'El regalo para quien siempre está de viaje', 'Antes llevaba tres bolsas'],
    packs: false,
  },
  {
    id: 'hogar',
    match: /\b(hogar|lampar\w*|cojin\w*|mantas?|decoraci\w*|vela|velas|almohad\w*|sabanas?|organizador\w*|alfombr\w*|cortin\w*|jardin|plantas?|maceta\w*|home|lamps?|lights?|candles?|pillows?|blankets?|decor|rug|curtain|garden|storage)\b/g,
    noun: 'Detalle para tu casa',
    category: 'Hogar',
    fontPair: 'natural',
    mood: 'calido',
    tagline: 'Una casa que apetece',
    mission: 'Ayudar a que cada casa resulte más agradable con cambios pequeños.',
    hero: 'Un cambio pequeño que se nota en casa',
    heroSubtitle: 'Para tu salón, tu dormitorio o ese rincón que nunca terminas de resolver. Elige su sitio y disfrútalo.',
    subtitle: 'Para ese rincón que pedía algo',
    description: ['No hace falta una reforma para que una habitación cambie. A veces basta con un detalle en el lugar adecuado.', 'Mide el espacio antes de pedir, elige tu opción y pruébala en casa con tu luz y tus muebles.'],
    benefits: [
      { title: 'Encuentra su sitio', text: 'En el salón, en el dormitorio o en la entrada: pruébalo donde más te guste.' },
      { title: 'Sin obras', text: 'Un cambio que haces en una tarde, sin herramientas complicadas.' },
      { title: 'Combina con tu casa', text: 'Mézclalo con lo que ya tienes en lugar de empezar de cero.' },
      { title: 'Mide y acierta', text: 'Consulta las medidas y marca el hueco con cinta antes de pedir.' },
    ],
    highlights: [
      { title: 'Tu rincón favorito empieza aquí', text: 'Un asiento cómodo, buena luz y algo que te guste mirar. No hace falta mucho más para querer quedarse en casa.' },
      { title: 'Pruébalo con tu luz', text: 'Los colores cambian de una casa a otra. Míralo por la mañana y por la noche antes de decidir su sitio definitivo.' },
      { title: 'Marca el hueco antes', text: 'Con cinta de pintor y dos minutos sabrás si las medidas encajan. Es el truco más sencillo para acertar.' },
    ],
    steps: [
      { step: 'Mide el espacio', text: 'Marca el hueco con cinta y compáralo con las medidas.' },
      { step: 'Colócalo', text: 'Prueba dos o tres sitios antes de decidirte.' },
      { step: 'Mantenlo', text: 'Límpialo con un paño suave y según su etiqueta.' },
    ],
    faq: [
      { q: '¿Qué medidas tiene?', a: 'Están en el apartado de características. Si te falta alguna, escríbenos.' },
      { q: '¿Necesita montaje?', a: 'Si lo necesita, encontrarás las instrucciones del fabricante en la caja. Te ayudamos si te atascas.' },
      { q: '¿Y si no queda bien en mi casa?', a: 'Puedes devolverlo dentro del plazo, en buen estado y con su embalaje.' },
    ],
    cross: [
      { title: 'Manta ligera', text: 'Para las noches de sofá.' },
      { title: 'Cesta de almacenaje', text: 'Orden sin esconderlo todo.' },
      { title: 'Vela', text: 'El último toque del rincón.' },
    ],
    story: 'Pasamos mucho tiempo en casa y pocas veces la miramos con calma. Buscamos detalles sencillos que inviten a quedarse y los explicamos sin rodeos.',
    audience: 'Personas de 25 a 55 años que disfrutan mejorando su casa poco a poco',
    needs: ['Ideas sencillas para decorar', 'Medidas claras', 'Poder probar en casa'],
    pains: ['Compras que no encajan en el espacio', 'Colores distintos a los de la foto', 'Rincones que nunca se terminan'],
    hooks: ['Este rincón llevaba dos años vacío', 'Lo coloco y te enseño el resultado', 'El regalo para quien estrena casa', 'La misma habitación con un solo cambio'],
    packs: true,
  },
];

export const GENERAL: Niche = {
  id: 'general',
  match: /$^/g,
  noun: 'Producto',
  category: 'General',
  fontPair: 'geometrica',
  mood: 'neutro',
  tagline: 'Cosas útiles, bien explicadas',
  mission: 'Vender pocas cosas, útiles y explicadas con claridad.',
  hero: 'Hazte el día un poco más fácil',
  heroSubtitle: 'Una compra sencilla, con información clara y tiempo para decidir. Descubre si encaja contigo.',
  subtitle: 'Útil, sencillo y a tu ritmo',
  description: ['A veces lo que mejora el día es algo pequeño. Este producto está pensado para resolver una necesidad concreta sin complicarte.', 'Consulta las características, elige tu opción y pruébalo en casa. Si no es lo que buscabas, puedes devolverlo dentro del plazo.'],
  benefits: [
    { title: 'Fácil de usar', text: 'Sigue la guía rápida y empieza el mismo día.' },
    { title: 'Para tu día a día', text: 'Pensado para usarse a menudo, no para guardarlo en un cajón.' },
    { title: 'Información clara', text: 'Te contamos lo que sabemos del producto antes de que compres.' },
    { title: 'Decide con calma', text: 'Pruébalo en casa y tómate tu tiempo dentro del plazo de devolución.' },
  ],
  highlights: [
    { title: 'Lo sencillo funciona', text: 'Cuando algo se entiende a la primera, se usa más. Esa es la idea detrás de lo que vendemos.' },
    { title: 'Pruébalo en tu rutina', text: 'La mejor forma de saber si algo te sirve es usarlo unos días en casa, en tu contexto y a tu ritmo.' },
    { title: 'Pregunta antes de comprar', text: 'Si te falta un dato, escríbenos. Preferimos una duda resuelta a una devolución.' },
  ],
  steps: [
    { step: 'Ábrelo y revísalo', text: 'Comprueba que ha llegado todo y lee las indicaciones.' },
    { step: 'Pruébalo', text: 'Úsalo unos días en tu rutina habitual.' },
    { step: 'Cuídalo', text: 'Sigue las recomendaciones del fabricante para conservarlo bien.' },
  ],
  faq: [
    { q: '¿Cómo sé si es para mí?', a: 'Consulta las características y cuéntanos para qué lo quieres. Te ayudamos a decidir.' },
    { q: '¿Tiene garantía?', a: 'Sí, la garantía legal de conformidad que corresponde a los productos nuevos.' },
    { q: '¿Puedo pedirlo para regalar?', a: 'Sí, indica en el pedido la dirección de quien lo recibe.' },
  ],
  cross: [
    { title: 'Funda o estuche', text: 'Para guardarlo y transportarlo.' },
    { title: 'Kit de cuidado', text: 'Para mantenerlo en buen estado.' },
    { title: 'Tarjeta de regalo', text: 'Para acertar siempre.' },
  ],
  story: 'Preferimos vender pocas cosas y explicarlas bien. Te contamos lo que sabemos de cada producto, respondemos a tus dudas y te damos tiempo para probarlo.',
  audience: 'Personas que buscan una solución práctica y comparan antes de comprar por internet',
  needs: ['Entender rápido para qué sirve', 'Confianza en la tienda', 'Devolver sin problemas'],
  pains: ['Descripciones confusas', 'Tiendas que no responden', 'Compras que no cumplen lo esperado'],
  hooks: ['Esto me pasaba todos los días', 'Lo pruebo por primera vez delante de ti', 'Un regalo útil de verdad', 'Cómo lo hacía antes y cómo lo hago ahora'],
  packs: true,
};

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Tipo de producto a partir del título (lo que más pesa), la categoría y la descripción. */
export function detectNiche(p: { title: string; category?: string; description?: string }): Niche {
  const title = plain(p.title);
  const head = title.split(/\s+/).slice(0, 4).join(' ');
  const category = plain(p.category ?? '');
  const description = plain(p.description ?? '').slice(0, 1500);
  const hits = (s: string, re: RegExp) => new Set(s.match(re) ?? []).size;
  let best = GENERAL;
  let bestScore = 0;
  for (const n of NICHES) {
    // El nombre del producto va al principio; los extras («con linterna LED»), detrás.
    const score = hits(head, n.match) * 8 + hits(title, n.match) * 5 + hits(category, n.match) * 4 + hits(description, n.match);
    if (score > bestScore) {
      best = n;
      bestScore = score;
    }
  }
  return best;
}

const ES = /\b(de|la|el|los|las|para|con|sin|y|en|una?|por|del)\b/g;
const EN = /\b(the|and|for|with|men|mens|women|womens|kids|our|made|of|from|your|is|in|set|pack|new|wool|cotton|steel|leather|wireless|portable|black|white)\b/g;

/** ¿El texto está en español? Ante la duda (nombres propios, una sola palabra) se considera que sí. */
export function looksSpanish(text: string): boolean {
  const t = plain(text).replace(/['’]s\b/g, 's');
  const es = (t.match(ES) ?? []).length;
  const en = (t.match(EN) ?? []).length;
  if (es === 0 && en === 0) return !NICHES.some((n) => (t.match(n.match) ?? []).some((w) => ENGLISH_NOUNS.test(w)));
  return es >= en;
}
const ENGLISH_NOUNS = /^(sneakers?|shoes?|runners?|boots?|slippers?|loafers?|shirts?|hoodies?|sweaters?|jackets?|dress|dresses|pants|socks?|dogs?|cats?|pets?|toys?|cream|skincare|bottles?|mugs?|tumblers?|knife|cup|flask|headphones?|earbuds?|charger|speaker|keyboard|mouse|dumbbells?|rings?|necklaces?|bracelets?|earrings?|watch|watches|backpacks?|bags?|luggage|wallet|lamps?|lights?|candles?|pillows?|blankets?|rug)$/;

const FACTS: [string, string, RegExp][] = [
  ['Material', 'Lana merina', /\bmerino\b|lana merina/],
  ['Material', 'Algodón', /\bcotton\b|\balgodon\b/],
  ['Material', 'Lino', /\blinen\b|\blino\b/],
  ['Material', 'Cuero', /\b(genuine |real )?leather\b|\bcuero\b|piel autentica/],
  ['Material', 'Acero inoxidable', /stainless steel|acero inoxidable/],
  ['Material', 'Silicona', /\bsilicone\b|\bsilicona\b/],
  ['Material', 'Bambú', /\bbamboo\b|\bbambu\b/],
  ['Material', 'Cerámica', /\bceramic\b|\bceramica\b/],
  ['Material', 'Madera', /\bwood(en)?\b|\bmadera\b/],
  ['Material', 'Aluminio', /\balumin(i)?um\b|\baluminio\b/],
  ['Cuidado', 'Apto para lavadora', /machine washable|(lavable|apto|lavar) (a|en|para) (la )?(maquina|lavadora)/],
  ['Conexión', 'Bluetooth', /\bbluetooth\b/],
  ['Funciones', 'Inalámbrico', /\b(wireless|cordless|inalambric[oa]s?)\b/],
  ['Funciones', 'Apagado automático', /auto(matic)?[- ]?(shut ?off|power ?off)|apagado automatico/],
  ['Funciones', 'Linterna LED', /(led (flash)?light|linterna led|luz led)/],
  ['Funciones', 'Pantalla digital', /(digital (display|gauge)|manometro digital|pantalla (digital|led|lcd))/],
  ['Conexión', 'USB-C', /\busb-?c\b/],
];

/** Datos que la página de origen menciona expresamente. Se descartan las menciones negadas («sin cuero», «leather-free»). */
export function extractFacts(text: string): { label: string; value: string }[] {
  const t = plain(text);
  const found = new Map<string, string[]>();
  for (const [label, value, re] of FACTS) {
    const m = re.exec(t);
    if (!m) continue;
    const before = t.slice(Math.max(0, m.index - 18), m.index);
    const after = t.slice(m.index + m[0].length, m.index + m[0].length + 6);
    if (/\b(sin|no|not|without|non|vegan|vegano|faux|like|tipo|imitacion)\b[\s\w-]*$/.test(before) || /^[- ]?(free|like)/.test(after)) continue;
    found.set(label, [...(found.get(label) ?? []), value]);
  }
  const UNITS: [string, RegExp, string][] = [['Presión máxima', /\b(\d{2,3}) ?psi\b/, 'PSI'], ['Batería', /\b(\d{3,5}) ?mah\b/, 'mAh'], ['Potencia', /\b(\d{1,4}) ?w\b/, 'W'], ['Voltaje', /\b(\d{1,3}) ?v\b/, 'V']];
  for (const [label, re, unit] of UNITS) {
    const m = t.match(re);
    if (m) found.set(label, [`${m[1]} ${unit}`]);
  }
  const capacity = t.match(/\b(\d{2,4}) ?ml\b|\b(\d(?:[.,]\d)?) ?(?:l|litros?)\b/);
  if (capacity) found.set('Capacidad', [capacity[1] ? `${capacity[1]} ml` : `${capacity[2].replace('.', ',')} l`]);
  return [...found].map(([label, v]) => ({ label, value: v.join(', ') }));
}

const OPTION_NAMES: Record<string, string> = { size: 'Talla', color: 'Color', colour: 'Color', material: 'Material', style: 'Modelo', model: 'Modelo', length: 'Largo', quantity: 'Cantidad', scent: 'Aroma', flavor: 'Sabor', flavour: 'Sabor' };
const translateOption = (name: string) => OPTION_NAMES[name.trim().toLowerCase()] ?? name;

/** Traduce los nombres de las opciones (Size → Talla) en el producto y en sus variantes. */
export function localizeOptions<T extends { options: { name: string; values: string[] }[]; variants: { options: Record<string, string> }[] }>(p: T): T {
  if (!p.options.some((o) => translateOption(o.name) !== o.name)) return p;
  return {
    ...p,
    options: p.options.map((o) => ({ ...o, name: translateOption(o.name) })),
    variants: p.variants.map((v) => ({ ...v, options: Object.fromEntries(Object.entries(v.options ?? {}).map(([k, x]) => [translateOption(k), x])) })),
  };
}
