// Built-in nutrition table: no AI, works offline.
// Values are per 100 g of the food as usually weighed (raw, or dry for grains and pasta; drained for tinned beans and fish),
// from standard food-composition data (USDA-style typical values). Carbohydrate includes fibre.
// Brands differ: treat results as estimates, roughly ±10-20%.
//
// Entry: [aliases, kcal, carbs, protein, fat, aisle, units]
//  aliases: names separated by |; an ingredient matches the alias whose words it contains most of.
//  units (grams, optional): each (one item), slice, tbsp, tsp, cup, tin, d (density g/ml for liquids, default 1).
// To add a food: add a line, then run `npm test`.

const T=[
 // ---- grains, bread, cereals
 ['oat|rolled oat|porridge oat|oatmeal',379,68,13,6.5,'Pantry',{cup:80,tbsp:10}],
 ['granola',450,64,10,17,'Pantry',{cup:110}],
 ['muesli',362,66,10,6,'Pantry',{cup:85}],
 ['cornflake',357,84,7.5,.4,'Pantry'],
 ['weetabix|wheat biscuit',362,69,12,2,'Pantry',{each:19}],
 ['rice|white rice|basmati|basmati rice|jasmine rice|arborio rice|risotto rice',360,80,6.6,.6,'Pantry',{cup:185}],
 ['brown rice',367,76,7.5,2.7,'Pantry',{cup:190}],
 ['cooked rice|cooked white rice|microwave rice',130,28,2.7,.3,'Pantry',{cup:160}],
 ['pasta|spaghetti|penne|fusilli|macaroni|linguine|tagliatelle|lasagne sheet',371,75,13,1.5,'Pantry'],
 ['wholewheat pasta|whole wheat pasta',348,72,14,2.5,'Pantry'],
 ['cooked pasta',158,31,5.8,.9,'Pantry'],
 ['egg noodle',384,71,14,4.4,'Pantry'],
 ['rice noodle|vermicelli',364,80,6,.6,'Pantry'],
 ['sorghum',329,72,11,3.5,'Pantry'],
 ['buckwheat',343,72,13,3.4,'Pantry'],
 ['quinoa',368,64,14,6.1,'Pantry',{cup:170}],
 ['couscous',376,77,12.8,.6,'Pantry',{cup:175}],
 ['bulgur|bulgur wheat',342,76,12,1.3,'Pantry'],
 ['polenta|cornmeal',370,79,7,1.8,'Pantry'],
 ['flour|plain flour|self raising flour|all purpose flour',364,76,10,1,'Pantry',{cup:125,tbsp:8}],
 ['wholemeal flour|whole wheat flour',340,72,13,2.5,'Pantry',{cup:120,tbsp:8}],
 ['breadcrumb',395,72,13,5.3,'Pantry',{tbsp:7}],
 ['bread|white bread',266,49,9,3.3,'Bakery',{slice:30}],
 ['sourdough|sourdough bread',272,52,11,2.4,'Bakery',{slice:45}],
 ['wholemeal bread|brown bread|whole wheat bread|granary bread|multigrain bread|seeded bread',247,41,13,3.4,'Bakery',{slice:38}],
 ['bagel',257,50,10,1.6,'Bakery',{each:90}],
 ['tortilla|tortilla wrap|wrap|flour tortilla',312,52,8.3,8,'Bakery',{each:62}],
 ['pitta|pita|pitta bread|pita bread',275,56,9,1.2,'Bakery',{each:60}],
 ['english muffin',227,44,8,1.8,'Bakery',{each:60}],
 ['bread roll|roll|bun',280,50,9,4,'Bakery',{each:60}],
 ['naan|naan bread',300,50,9,7,'Bakery',{each:90}],
 ['crumpet',198,40,6,1,'Bakery',{each:50}],
 ['rice cake',387,81,8,2.8,'Pantry',{each:9}],
 ['cracker|crispbread',420,70,10,10,'Pantry',{each:10}],

 // ---- dairy and eggs
 ['milk|semi skimmed milk|2% milk',50,4.8,3.3,2,'Dairy',{d:1.03,cup:250}],
 ['whole milk|full fat milk',61,4.8,3.2,3.3,'Dairy',{d:1.03,cup:250}],
 ['skimmed milk|skim milk|fat free milk',34,5,3.4,.1,'Dairy',{d:1.03,cup:250}],
 ['chocolate milk',83,12,3.2,2.3,'Dairy',{d:1.04}],
 ['oat milk',46,6.7,1,1.5,'Dairy',{d:1.03,cup:250}],
 ['almond milk',13,.3,.4,1.1,'Dairy',{d:1.02,cup:250}],
 ['soy milk|soya milk',43,2.5,3.3,1.8,'Dairy',{d:1.03,cup:250}],
 ['greek yoghurt|greek yogurt|greek style yoghurt|greek style yogurt',97,3.9,9,5,'Dairy',{cup:245,tbsp:15}],
 ['fat free greek yoghurt|fat free greek yogurt|0% greek yoghurt|0% greek yogurt|nonfat greek yogurt',59,3.6,10.3,.4,'Dairy',{cup:245,tbsp:15}],
 ['yoghurt|yogurt|natural yoghurt|natural yogurt|plain yoghurt|plain yogurt',61,4.7,3.5,3.3,'Dairy',{cup:245,tbsp:15}],
 ['skyr',63,4,11,.2,'Dairy'],
 ['kefir',52,4.5,3.4,2,'Dairy',{d:1.03}],
 ['cottage cheese',98,3.4,11,4.3,'Dairy',{tbsp:15}],
 ['cheese|cheddar|cheddar cheese',403,1.3,23,33,'Dairy',{slice:20}],
 ['mozzarella',254,2.2,18,19,'Dairy',{each:125}],
 ['parmesan|parmigiano',392,3.2,36,26,'Dairy',{tbsp:5}],
 ['feta',264,4,14,21,'Dairy'],
 ['halloumi',321,2,21,25,'Dairy'],
 ['ricotta',174,3,11,13,'Dairy'],
 ['cream cheese|soft cheese',342,5.5,6,34,'Dairy',{tbsp:15}],
 ['double cream|heavy cream',467,1.6,1.7,50,'Dairy',{d:1,tbsp:15}],
 ['single cream|light cream',193,3.9,2.7,19,'Dairy',{d:1}],
 ['creme fraiche|sour cream',290,2.5,2.4,30,'Dairy',{tbsp:15}],
 ['butter',717,.1,.9,81,'Dairy',{tbsp:14,tsp:5}],
 ['ghee',900,0,0,100,'Dairy',{tbsp:13}],
 ['egg',143,.7,12.6,9.5,'Dairy',{each:50}],
 ['egg white',52,.7,10.9,.2,'Dairy',{each:33}],

 // ---- meat, fish, plant protein
 ['chicken|chicken breast',120,0,22.5,2.6,'Meat & fish'],
 ['chicken thigh',121,0,19.7,4.1,'Meat & fish'],
 ['beef|beef strip|steak|sirloin',150,0,22,7,'Meat & fish'],
 ['beef mince|minced beef|ground beef',254,0,17,20,'Meat & fish'],
 ['lean beef mince|lean minced beef|lean ground beef|extra lean beef mince',137,0,21,5,'Meat & fish'],
 ['turkey mince|minced turkey|ground turkey',148,0,19.7,7.7,'Meat & fish'],
 ['turkey|turkey breast',114,0,23.7,1.5,'Meat & fish'],
 ['sliced turkey|deli turkey|turkey slice|turkey ham',104,3.5,17,2,'Meat & fish'],
 ['pork|pork loin',143,0,21,6,'Meat & fish'],
 ['pork mince|minced pork|ground pork',263,0,17,21,'Meat & fish'],
 ['lamb mince|minced lamb|ground lamb',282,0,16.6,23.4,'Meat & fish'],
 ['sausage|pork sausage',250,5,14,19,'Meat & fish',{each:57}],
 ['bacon|bacon rasher',400,1.3,12.6,39,'Meat & fish',{each:25,slice:25}],
 ['ham',145,1.5,21,6,'Meat & fish',{slice:15}],
 ['salmon|salmon fillet',208,0,20,13,'Meat & fish',{each:125}],
 ['smoked salmon',117,0,18.3,4.3,'Meat & fish'],
 ['cod|cod fillet|white fish|haddock|hake|hake fillet',82,0,17.8,.7,'Meat & fish',{each:140}],
 ['tuna|tinned tuna|canned tuna|tuna chunk',116,0,25.5,.8,'Meat & fish',{tin:110}],
 ['tuna steak',109,0,24,.5,'Meat & fish',{each:140}],
 ['prawn|shrimp|king prawn',85,.2,20,.5,'Meat & fish'],
 ['mackerel',205,0,18.6,13.9,'Meat & fish'],
 ['sardine',208,0,24.6,11.5,'Meat & fish',{tin:90}],
 ['tofu|firm tofu|extra firm tofu',144,2.8,17.3,8.7,'Dairy'],
 ['silken tofu',55,3,4.8,2.7,'Dairy'],
 ['tempeh',192,7.6,20,10.8,'Dairy'],
 ['quorn|quorn mince|mycoprotein',105,4.5,14.5,2,'Frozen'],
 ['whey|whey protein|protein powder',390,8,78,5,'Pantry',{each:30,tbsp:10}],

 // ---- beans, lentils, nuts, seeds
 ['lentil|red lentil|green lentil|brown lentil|puy lentil',352,63,24.6,1.1,'Pantry'],
 ['cooked lentil|tinned lentil|canned lentil',116,20,9,.4,'Pantry',{tin:265}],
 ['chickpea|tinned chickpea|canned chickpea',139,23,7,2.6,'Pantry',{tin:240}],
 ['dried chickpea|dry chickpea',378,63,20.5,6,'Pantry'],
 ['black bean|tinned black bean',105,18.7,7,.3,'Pantry',{tin:240}],
 ['kidney bean|red kidney bean',100,17,7,.5,'Pantry',{tin:240}],
 ['cannellini bean|white bean|haricot bean',95,16,6.7,.5,'Pantry',{tin:240}],
 ['butter bean|lima bean',90,14,7,.4,'Pantry',{tin:240}],
 ['baked bean',94,21,4.8,.4,'Pantry',{tin:415}],
 ['edamame',121,8.9,11.9,5.2,'Frozen'],
 ['hummus|houmous',166,14.3,7.9,9.6,'Pantry',{tbsp:15}],
 ['peanut butter',588,20,25,50,'Pantry',{tbsp:16,tsp:5}],
 ['almond butter',614,19,21,56,'Pantry',{tbsp:16}],
 ['peanut',567,16,26,49,'Pantry'],
 ['almond',579,21.6,21,50,'Pantry'],
 ['cashew',553,30,18,44,'Pantry'],
 ['walnut',654,13.7,15,65,'Pantry'],
 ['hazelnut',628,17,15,61,'Pantry'],
 ['pistachio',560,28,20,45,'Pantry'],
 ['pine nut',673,13,13.7,68,'Pantry'],
 ['chia|chia seed',486,42,17,31,'Pantry',{tbsp:12}],
 ['flaxseed|linseed|ground flaxseed',534,29,18,42,'Pantry',{tbsp:10}],
 ['sunflower seed',584,20,21,51,'Pantry',{tbsp:9}],
 ['mixed seed|seed mix',570,15,22,47,'Pantry',{tbsp:9,tsp:3}],
 ['pumpkin seed|pepita',559,10.7,30,49,'Pantry',{tbsp:9}],
 ['sesame seed',573,23,17.7,50,'Pantry',{tbsp:9}],
 ['tahini',595,21,17,54,'Pantry',{tbsp:15}],
 ['coconut flake|desiccated coconut|coconut chip|shredded coconut',660,24,6.9,64.5,'Pantry',{tbsp:5}],

 // ---- fruit
 ['banana',89,22.8,1.1,.3,'Produce',{each:118}],
 ['apple',52,13.8,.3,.2,'Produce',{each:180}],
 ['orange',47,11.8,.9,.1,'Produce',{each:140}],
 ['pear',57,15,.4,.1,'Produce',{each:180}],
 ['blueberry',57,14.5,.7,.3,'Produce',{cup:148}],
 ['strawberry',32,7.7,.7,.3,'Produce',{cup:150,each:12}],
 ['raspberry',52,12,1.2,.7,'Produce',{cup:125}],
 ['berry|mixed berry|frozen berry|summer fruit',50,11.5,.8,.3,'Frozen',{cup:140}],
 ['cherry|frozen cherry',55,13.5,1,.2,'Frozen',{each:8}],
 ['mango',60,15,.8,.4,'Produce',{each:200}],
 ['pineapple',50,13,.5,.1,'Produce'],
 ['grape',69,18,.7,.2,'Produce'],
 ['kiwi|kiwi fruit',61,14.7,1.1,.5,'Produce',{each:75}],
 ['avocado',160,8.5,2,14.7,'Produce',{each:150}],
 ['lemon',29,9.3,1.1,.3,'Produce',{each:85}],
 ['lime',30,10.5,.7,.2,'Produce',{each:65}],
 ['lemon juice|lime juice',22,6.9,.4,.2,'Produce',{d:1.03}],
 ['date|deglet nour date',282,75,2.5,.4,'Pantry',{each:7}],
 ['medjool date|medjool',277,75,1.8,.2,'Pantry',{each:24}],
 ['raisin|sultana',299,79,3.1,.5,'Pantry',{tbsp:10}],
 ['dried apricot',241,63,3.4,.5,'Pantry',{each:8}],

 // ---- vegetables
 ['potato|baby potato|new potato|baking potato|jacket potato|white potato',77,17.5,2,.1,'Produce',{each:250}],
 ['sweet potato',86,20,1.6,.1,'Produce',{each:130}],
 ['spinach|baby spinach',23,3.6,2.9,.4,'Produce'],
 ['kale',35,4.4,2.9,1.5,'Produce'],
 ['broccoli|tenderstem broccoli',34,6.6,2.8,.4,'Produce'],
 ['cauliflower',25,5,1.9,.3,'Produce'],
 ['green bean|fine bean|runner bean',31,7,1.8,.2,'Produce'],
 ['pea|frozen pea|garden pea',77,13.6,5.2,.4,'Frozen',{cup:145}],
 ['sweetcorn|corn',86,19,3.3,1.4,'Frozen',{tin:200}],
 ['mixed vegetable|frozen mixed vegetable|stir fry vegetable',65,13,3.3,.5,'Frozen'],
 ['tomato|cherry tomato|plum tomato|vine tomato',18,3.9,.9,.2,'Produce',{each:120}],
 ['tinned tomato|chopped tomato|canned tomato|plum tomatoes tinned',24,4,1.2,.2,'Pantry',{tin:400}],
 ['passata',32,6,1.4,.2,'Pantry',{d:1.03}],
 ['tomato puree|tomato paste',82,19,4.3,.5,'Pantry',{tbsp:16,tsp:5}],
 ['bell pepper|pepper|red pepper|green pepper|yellow pepper|capsicum',26,6,1,.3,'Produce',{each:120}],
 ['onion|red onion|white onion|brown onion',40,9.3,1.1,.1,'Produce',{each:150}],
 ['spring onion|scallion|green onion',32,7.3,1.8,.2,'Produce',{each:15}],
 ['shallot',72,17,2.5,.1,'Produce',{each:25}],
 ['garlic|garlic clove',149,33,6.4,.5,'Produce',{each:4}],
 ['ginger|fresh ginger',80,18,1.8,.8,'Produce',{tbsp:6,tsp:2}],
 ['carrot',41,9.6,.9,.2,'Produce',{each:70}],
 ['courgette|zucchini',17,3.1,1.2,.3,'Produce',{each:200}],
 ['aubergine|eggplant',25,6,1,.2,'Produce',{each:300}],
 ['baby marrow',17,3.1,1.2,.3,'Produce',{each:100}],
 ['gem squash',33,7,1,.1,'Produce',{each:180}],
 ['snap pea|sugar snap pea|mangetout|snow pea',42,7.5,2.8,.2,'Produce'],
 ['mushroom',22,3.3,3.1,.3,'Produce',{each:18}],
 ['cucumber',15,3.6,.7,.1,'Produce',{each:300}],
 ['lettuce|salad leaf|mixed salad|rocket|arugula|mixed leaf',17,3,1.5,.3,'Produce'],
 ['celery',16,3,.7,.2,'Produce',{each:40}],
 ['leek',61,14,1.5,.3,'Produce',{each:150}],
 ['cabbage|red cabbage',25,5.8,1.3,.1,'Produce'],
 ['butternut squash|squash|pumpkin',45,11.7,1,.1,'Produce'],
 ['beetroot|beet',43,9.6,1.6,.2,'Produce',{each:80}],
 ['asparagus',20,3.9,2.2,.1,'Produce',{each:16}],
 ['pak choi|bok choy',13,2.2,1.5,.2,'Produce',{each:100}],
 ['bean sprout|beansprout',30,6,3,.2,'Produce'],
 ['chilli|chili|red chilli|green chilli',40,8.8,1.9,.4,'Produce',{each:15}],
 ['herb|basil|parsley|coriander|cilantro|mint|dill|chive',25,4,3,.5,'Produce',{tbsp:3}],

 // ---- oils, sauces, sweeteners, drinks
 ['olive oil|extra virgin olive oil|oil|vegetable oil|rapeseed oil|sunflower oil',884,0,0,100,'Pantry',{d:.91}],
 ['coconut oil',892,0,0,99,'Pantry',{d:.92}],
 ['sesame oil',884,0,0,100,'Pantry',{d:.92}],
 ['coconut milk|tinned coconut milk',197,2.8,2,21,'Pantry',{d:1,tin:400}],
 ['light coconut milk|reduced fat coconut milk',73,3,.7,6.6,'Pantry',{d:1,tin:400}],
 ['soy sauce|soya sauce|tamari',53,4.9,8.1,.6,'Pantry',{d:1.15}],
 ['curry paste|thai curry paste|red curry paste|green curry paste',130,12,2,8,'Pantry',{tbsp:15}],
 ['harissa|harissa paste',120,8,2,9,'Pantry',{tbsp:15}],
 ['chilli sauce|chili sauce|hot sauce|hot chilli sauce|sriracha',90,19,1.5,1,'Pantry',{tbsp:17}],
 ['sweet chilli sauce|sweet chili sauce',220,52,.5,.5,'Pantry',{tbsp:17}],
 ['guacamole',155,8.5,2,13.5,'Produce',{tbsp:15}],
 ['nutritional yeast|yeast flake',380,36,50,5,'Pantry',{tbsp:5}],
 ['pesto|basil pesto|green pesto',430,5,5,43,'Pantry',{tbsp:15}],
 ['mayonnaise|mayo',680,.6,1,75,'Pantry',{tbsp:14}],
 ['ketchup|tomato ketchup',101,27,1,.1,'Pantry',{tbsp:17}],
 ['mustard',66,5.8,4,3.3,'Pantry',{tsp:5}],
 ['vinegar|balsamic vinegar|cider vinegar|wine vinegar',40,8,.3,0,'Pantry',{d:1.05}],
 ['stock|broth|chicken stock|vegetable stock|beef stock',5,.5,.6,.2,'Pantry',{d:1}],
 ['stock cube|bouillon',250,15,10,15,'Pantry',{each:10,tsp:5}],
 ['honey',304,82,.3,0,'Pantry',{d:1.42,tbsp:21,tsp:7}],
 ['maple syrup',260,67,0,.1,'Pantry',{d:1.32,tbsp:20}],
 ['golden syrup|agave|agave syrup',320,80,0,0,'Pantry',{d:1.4,tbsp:20}],
 ['jam|jelly|fruit spread|marmalade',278,69,.4,.1,'Pantry',{tbsp:20,tsp:7}],
 ['sugar|caster sugar|granulated sugar|brown sugar|icing sugar',387,100,0,0,'Pantry',{tbsp:12.5,tsp:4,cup:200}],
 ['dark chocolate',598,46,7.8,43,'Pantry'],
 ['cacao nib',600,34,13,50,'Pantry',{tbsp:7.5}],
 ['cocoa|cocoa powder|cacao',228,58,20,14,'Pantry',{tbsp:5}],
 ['cornflour|cornstarch',381,91,.3,.1,'Pantry',{tbsp:8}],
 ['orange juice',45,10.4,.7,.2,'Drinks',{d:1.04}],
 ['fruit juice|apple juice|juice',46,11.3,.1,.1,'Drinks',{d:1.04}],
 ['coconut water',19,3.7,.7,.2,'Drinks',{d:1.02}],
 ['energy gel|gel',270,68,0,0,'Pantry',{each:40}],

 // ---- negligible energy (counted so they don't block a recipe)
 ['salt|sea salt|pepper black|black pepper|water|ice|baking powder|bicarbonate of soda|baking soda',0,0,0,0,'Pantry'],
 ['spice|garlic powder|onion powder|allspice|cayenne|cayenne pepper|italian seasoning|italian rub|fennel seed|fenugreek seed|mustard seed|cumin seed|cumin|paprika|smoked paprika|cinnamon|turmeric|chilli powder|chilli flake|chili flake|curry powder|garam masala|oregano|thyme|rosemary|mixed herb|dried herb|nutmeg|ground ginger|vanilla|vanilla extract|bay leaf',300,55,12,10,'Pantry',{tsp:2.5,tbsp:7}],
];

// ---- name matching
function stem(w){
 if(w.length<=3||/(ss|us|is)$/.test(w))return w;
 if(w.endsWith('ies'))return w.slice(0,-3)+'y';
 if(/(oes|ches|shes)$/.test(w))return w.slice(0,-2);
 if(w.endsWith('s'))return w.slice(0,-1);
 return w;
}
const words=s=>String(s).toLowerCase().replace(/[()\[\],.\/]/g,' ').replace(/[^a-z0-9%\s-]/g,'').split(/[\s-]+/).filter(Boolean).map(stem);

const FOODS=T.map(([al,k,c,p,f,a,u])=>({names:al.split('|'),k,c,p,f,a,u:u||{},keys:al.split('|').map(x=>words(x))}));

// Best table entry for an ingredient name, or null. Score: most alias words present; ties go to the longer alias.
export function findFood(name){
 const all=new Set(words(name));
 let best=null,bs=0,bl=0;
 for(const food of FOODS)for(const key of food.keys){
  if(!key.every(w=>all.has(w)))continue; // every word of the alias must be in the name
  const s=key.length,l=key.join(' ').length;
  if(s>bs||(s===bs&&l>bl)){best=food;bs=s;bl=l}
 }
 return best;
}

// Grams for an amount in a recipe unit, or null if the table cannot convert it.
export function grams(food,q,unit){
 const u=food.u,d=u.d||1;
 switch(unit){
  case'g':return q;
  case'ml':return q*d;
  case'tbsp':return q*(u.tbsp||15*d);
  case'tsp':return q*(u.tsp||(u.tbsp?u.tbsp/3:5*d));
  case'pinch':return q*.4;
  case'cup':return u.cup?q*u.cup:u.d?q*240*d:null;
  case'slices':return u.slice?q*u.slice:u.each?q*u.each:null;
  case'tin':return u.tin?q*u.tin:null;
  case'':return u.each?q*u.each:null;
  default:return null;
 }
}

// Macros for a list of [name, amount, unit, aisle] (amounts per serving).
// Returns {k,c,p,f} rounded, `missing`: names that could not be matched or converted, and `aisles` suggestions by index.
export function calcNutrition(ing){
 const t={k:0,c:0,p:0,f:0},missing=[],aisles=[];
 (ing||[]).forEach(([name,q,unit],i)=>{
  const food=findFood(name),g=food&&grams(food,+q||0,unit||'');
  if(!food||g==null){missing.push(name);return}
  aisles[i]=food.a;
  t.k+=food.k*g/100;t.c+=food.c*g/100;t.p+=food.p*g/100;t.f+=food.f*g/100;
 });
 return{k:Math.round(t.k),c:Math.round(t.c),p:Math.round(t.p),f:Math.round(t.f),missing,aisles};
}
export const FOOD_COUNT=FOODS.length;
