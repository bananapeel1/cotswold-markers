import type { Files } from "@/lib/paintEngine";
import type { Story } from "@/data/types";

/** Scenes from the stories, painted: what a walker can't see from the post any more. */

export interface StoryPainting {
  /** File name in the folder below, without -ink, -mask or -colour. */
  art: string;
  when: string;
  alt: string;
  /** What is known and what is imagined, in a sentence. */
  note: string;
  /** Words the story must contain. Stories get rewritten in /admin, and a picture of something else is worse than none. */
  about: string;
}

const PAINTED: Record<string, StoryPainting> = {
  "story-broadway-falcons": {
    art: "broadway-bomber",
    when: "2 June 1943",
    alt: "Ink and watercolour picture: two Royal Observer Corps men look up from their post as a Whitley bomber passes in cloud beside Broadway Tower",
    note: "Painted from accounts of that day. How it looked is imagined.",
    about: "Whitley",
  },
  "story-dovers-olimpicks": {
    art: "dover-shins",
    when: "The Olimpick Games, 1600s",
    alt: "Ink and watercolour picture: two men in white smocks grip each other's shoulders, and one kicks the other in his straw-stuffed shins. A judge in a feathered hat holds up a finger, and a crowd cheers by striped tents",
    note: "The straw, the hold and the judge are real. The faces, clothes and tents are imagined.",
    about: "shins",
  },
  "story-broadway-tower": {
    art: "tower-bath",
    when: "1870s",
    alt: "Ink and watercolour picture: William Morris, with wild curly hair and a big beard, sits in a tin bath on the roof of Broadway Tower, reaching for a bar of soap that the wind is carrying off",
    note: "The roof, the wind and the soap come from his daughter. The tin bath, and how it all looked, are imagined.",
    about: "soap",
  },
  "story-broadway-nuclear-bunker": {
    art: "tower-bunker",
    when: "1960s",
    alt: "Ink and watercolour picture: a slice through a field near Broadway Tower. A volunteer climbs down a ladder to a small underground room, where one person sits by the bunks with a mug and another writes at a table under a dial",
    note: "Drawn from descriptions of posts like this one. The people, the colours and the exact layout are imagined.",
    about: "ladder",
  },
  "story-jackdaw-quarry": {
    art: "jackdaw-sea",
    when: "About 170 million years ago",
    alt: "Ink and watercolour picture: a walker with a rucksack climbs a slope out of a warm blue sea, past swimming ammonites and squid-like belemnites. Under the slope, the rock lies in flat layers",
    note: "The animals are known from fossils in Cotswold rock. Their colours are imagined, and so is the walker's timing.",
    about: "bottom of a sea",
  },
  "story-market-hall": {
    art: "campden-market-hall",
    when: "1940s",
    alt: "Ink and watercolour picture: the old Market Hall tied up with string, with a label that says America. Three townspeople pull hard on one end of the string while three others look on, not pleased",
    note: "The sale and the rescue are real. The string, the label and the tug of war are imagined.",
    about: "American buyer",
  },
  "story-wool-trade": {
    art: "campden-wool",
    when: "Late 1300s",
    alt: "Ink and watercolour picture: William Grevel, in a long red gown with a forked beard, holds a full purse beside a curly sheep and a tall stack of wool sacks. Two gold coins hang in the air",
    note: "The forked beard is on his brass in the church. The clothes, the purse and the size of the stack are imagined.",
    about: "Grevel",
  },
  "story-cotswold-lion": {
    art: "lion-woolsack",
    when: "No year in particular",
    alt: "Ink and watercolour picture: a curly white sheep with a long fringe stands on the big red Woolsack in the House of Lords. The Lords stare, and a man in a wig throws up a hand",
    note: "The Woolsack, the wool and the fringe are real. The visit isn't.",
    about: "Woolsack",
  },
  "story-dovers-hill-view": {
    art: "dovers-sold",
    when: "1926",
    alt: "Ink and watercolour picture: an artist sits on a hilltop beside a For Sale board marked Sold, holding a drawing. A bill lies in the grass behind him, and the vale spreads out below",
    note: "He did buy it, and he did have trouble paying. The board and the bill are imagined, and so is his face.",
    about: "auction",
  },
  "story-kiftsgate-stone": {
    art: "kiftsgate-news",
    when: "1760",
    alt: "Ink and watercolour picture: a man in a red coat reads from a scroll beside a tall stone in a wood, while villagers of all ages listen with wide eyes",
    note: "People did hear about George III here. The crowd, the clothes and the exact shape of the stone are imagined.",
    about: "George III",
  },
  "story-fish-hill-coaching": {
    art: "fish-hill-caves",
    when: "Probably never",
    alt: "Ink and watercolour picture: a slice through a hill shows a cave where three monks keep fish. Two hold a very large pink one, a yellow one jumps from a pool, and more lie on shelves",
    note: "This is the story people tell, not something we know. The fish are entirely made up.",
    about: "monks",
  },
  "story-fish-hill-nature": {
    art: "giants-steps",
    when: "Not very likely",
    alt: "Ink and watercolour picture: two enormous legs in walking boots climb stone steps with flowers along the tops. A walker with a rucksack stands at the bottom, about as tall as one step",
    note: "The quarry was real. The giant is only a name.",
    about: "giants",
  },
  "story-broadway-milestone": {
    art: "broadway-milestone",
    when: "Second World War",
    alt: "Ink and watercolour picture: a workman kneels to chisel the words off a milestone that still says To London 90 Miles. A guard watches, and a man in a dark coat holds a map",
    note: "The words really were removed. The stone is drawn bigger than it is, and the people are imagined.",
    about: "invasion",
  },
  "story-broadway-village": {
    art: "broadway-lanterns",
    when: "1885",
    alt: "Ink and watercolour picture: dusk in a garden full of flowers. A painter in a straw hat works at an easel while two girls in white hold glowing paper lanterns",
    note: "The garden, the girls, the white dresses and the lanterns are real. The painter's clothes are imagined.",
    about: "lanterns",
  },
  "story-oolite": {
    art: "gold-to-grey",
    when: "Now, and a long time from now",
    alt: "Ink and watercolour picture: a mason sets a pale new block into a wall. Along the wall the stones turn from cream to gold to grey, with spots of yellow and white lichen at the old end",
    note: "The colours are what weather does. It takes many years, and you'd never see it all on one wall like this.",
    about: "lichens",
  },
  "story-snowshill-manor": {
    art: "wade-cabinet",
    when: "About 1890",
    alt: "Ink and watercolour picture: a grandmother holds up a key, and a small boy stares into a tall black cabinet. Inside are two wax angels, a small golden Buddha, a compass and little drawers",
    note: "The black cabinet, the key and the Sunday visits are real. What's inside it here, and the room, are imagined.",
    about: "black cabinet",
  },
  "story-snowshill-lavender": {
    art: "snowshill-lavender",
    when: "1999",
    alt: "Ink and watercolour picture: three people kneel in a stony field, planting lavender by hand in long rows. A fourth walks up the field, and a tray of young plants waits beside them",
    note: "They did plant it by hand. The people and the exact field are imagined, and the first plants were smaller than this.",
    about: "lavender",
  },
  "story-shenberrow-camp": {
    art: "shenberrow-ditch",
    when: "More than 2,000 years ago",
    alt: "Ink and watercolour picture: a slice through a hilltop shows people digging a deep ditch with a wooden spade, passing baskets of earth up to a high bank. A mark shows the ditch is eleven feet deep",
    note: "The ditch and its depth are real. The people, their clothes and the fence on top are imagined.",
    about: "ditch",
  },
  "story-shenberrow-dig": {
    art: "shenberrow-pot",
    when: "About 2,000 years ago",
    alt: "Ink and watercolour picture: a finger presses a nail into a wet clay pot, adding to three rows of small curved marks. Through a doorway there is a green hill and one sheep",
    note: "The nail marks are real. The shape of the pot, the hand and the house are imagined.",
    about: "fingernails",
  },
  "story-stanton-village": {
    art: "stanton-dogs",
    when: "A Sunday, long ago",
    alt: "Ink and watercolour picture: three sheepdogs pull on chains fixed to the ends of a church bench. The people on the bench look startled or asleep, and the preacher carries on",
    note: "The worn wood is real. The dogs are what people say, and it may only be a story.",
    about: "sheepdogs",
  },
  "story-stanton-stott": {
    art: "stanton-lantern",
    when: "Early 1900s",
    alt: "Ink and watercolour picture: at dusk a man in a bowler hat stands on a ladder and reaches up to a glowing lantern on a wall. Three villagers and a dog look on from the street",
    note: "He did design the lanterns. The ladder and the evening are imagined, and so is the exact shape of the lantern.",
    about: "lanterns",
  },
  "story-stanway": {
    art: "stanway-fountain",
    when: "A Tuesday or Thursday in summer",
    alt: "Ink and watercolour picture: a very tall fountain shoots up beside Stanway House. Next to it, twelve people stand on each other's heads and still don't reach the top. A woman and a boy look up at it, and a pipe runs down from a pool on the hill",
    note: "The hill, the pipe and the height are real. Please don't try the other thing. You'd need a lot more than twelve.",
    about: "fountain",
  },
  "story-stanway-ghosts": {
    art: "stanway-pirates",
    when: "Summer 1923",
    alt: "Ink and watercolour picture: a man with a moustache and a boy, both in pirate hats, wave wooden swords on a flat boat. A skull and crossbones flies between them, with Stanway House behind",
    note: "The film and the boat are real. The hats, the swords and the flag are imagined.",
    about: "pirates",
  },
  "story-stumps-cross": {
    art: "stumps-cart",
    when: "The Middle Ages",
    alt: "Ink and watercolour picture: two horses bolt uphill with a cart that has three children in it. Loaves fly out behind, and a baker and his wife run after them, too far back",
    note: "This is the monks' story. The loaves are our idea. Remember, nobody was hurt.",
    about: "bolted",
  },
  "story-cromwells-seat": {
    art: "cromwell-desk",
    when: "23 December 1539",
    alt: "Ink and watercolour picture: Thomas Cromwell, in a black hat and a dark coat, writes at a desk in London by candlelight. Snow falls on the roofs outside, and a small portrait of a woman hangs beside a sign that says 23 December, London",
    note: "The date and the letter are real, and the hat and coat are in his portrait. The room, the snow and the picture on the wall are imagined.",
    about: "Cromwell",
  },
  "story-farmcote-chapel": {
    art: "farmcote-lady",
    when: "About 1590",
    alt: "Ink and watercolour picture: a stone man and his stone wife lie on a tomb in a small church. Her feet stick out over the end, and a mason has a saw ready. Another mason holds a measuring rod and looks worried",
    note: "She really was cut down. How it was done, and how the two of them look, are imagined.",
    about: "too long",
  },
  "story-hailes-holy-blood": {
    art: "hailes-margery",
    when: "1417",
    alt: "Ink and watercolour picture: a woman in white cries so hard that her tears make a puddle on the floor. Two of the three monks beside her hold their heads, and two pilgrims stare",
    note: "She did cry, and loudly. She often wore white, though we don't know that she did here. The puddle is imagined.",
    about: "Margery Kempe",
  },
  "story-hailes-ruins": {
    art: "hailes-glasses",
    when: "The 1400s",
    alt: "Ink and watercolour picture: an old monk in round glasses holds a book close to his nose in a cloister. One monk behind him is asleep on his feet, and another walks past with a mug of beer",
    note: "The glasses are real, and so were the rules about reading and taverns. The three monks are imagined.",
    about: "glasses",
  },
  "story-winchcombe": {
    art: "winchcombe-faces",
    when: "Any day you like",
    alt: "Ink and watercolour picture: four stone faces look down from a church wall: a demon with horns, a wide grin, a man in a squat hat pulling his mouth sideways, and one with its tongue out. Two children below pull faces back, and an older man looks up and smiles",
    note: "The grin, the hat and the demons are up there. These are not exact copies, and they aren't all on one wall.",
    about: "making a face",
  },
  "story-sudeley": {
    art: "sudeley-king",
    when: "1788",
    alt: "Ink and watercolour picture: King George III falls headfirst down a tower staircase, and his hat and wig fly off. Mrs Cox the housekeeper waits at the bottom with her arms up",
    note: "The fall, the stairs and Mrs Cox are real. The wig flying off is imagined.",
    about: "Mrs Cox",
  },
  "story-sudeley-katherine": {
    art: "sudeley-chapel",
    when: "Late 1700s",
    alt: "Ink and watercolour picture: a ruined chapel with no roof, and ivy on the walls. Two rabbits sit beside a flat stone in the long grass and one sits on it, and a clergyman stands holding his hat",
    note: "The ruin, the rabbits and the clergyman are in the records. How it looked is imagined.",
    about: "rabbits",
  },
  "story-sudeley-gardens": {
    art: "sudeley-dress",
    when: "1995",
    alt: "Ink and watercolour picture: Queen Elizabeth I in a white ruff and an enormous pink skirt. The pattern on the skirt is a garden of clipped green hedges, and a gardener is trimming it with shears while a visitor watches",
    note: "The garden did come from a dress in a painting. The colours and the pattern here are imagined.",
    about: "clipped",
  },
  "story-belas-knap-barrow": {
    art: "belas-door",
    when: "Now",
    alt: "Ink and watercolour picture: a grass mound with a stone doorway, a long stone across the top, and a curved wall on each side. The doorway is filled by a solid slab. A couple and a child look at it from the grass",
    note: "The shape is real. It's drawn a little bigger than life, and the visitors are imagined.",
    about: "doorway",
  },
  "story-belas-knap-landscape": {
    art: "belas-family",
    when: "About 5,700 years ago",
    alt: "Ink and watercolour picture: five people hold hands in front of a long grass mound at sunset, from a very old woman with a stick to a small child. A dog waits at the end of the line",
    note: "The five generations are real, and come from Hazleton North. The faces and clothes are imagined.",
    about: "five generations",
  },
  "story-postlip-hall": {
    art: "postlip-biro",
    when: "1960s",
    alt: "Ink and watercolour picture: a man at a desk presses a blotter onto a letter with a big ink blot, and has ink on his sleeve. A woman in orange holds up a very large ballpoint pen",
    note: "The blotting paper was made here. The office, the people and the size of the pen are imagined.",
    about: "blotting paper",
  },
  "story-postlip-chapel": {
    art: "postlip-chapel",
    when: "Now",
    alt: "Ink and watercolour picture: a small stone chapel with a zigzag arch over its door. A man rakes and a woman kneels by the flowers. On the path outside the wall, a walker listens with his eyes shut and his dog beside him",
    note: "The chapel and the zigzags are real. The garden and the people are imagined, and you can't see it this well from the path.",
    about: "zigzags",
  },
  "story-cleeve-ring": {
    art: "cleeve-eighteenth",
    when: "The 1890s",
    alt: "Ink and watercolour picture: a man in tweeds putts towards a flag marked 18 inside a round grassy bank on a hilltop. Two others watch, and so do three sheep",
    note: "It was the eighteenth hole. The players are imagined. The sheep are a fair guess.",
    about: "eighteenth hole",
  },
  "story-cleeve-hill-races": {
    art: "cleeve-gold-cup",
    when: "1819",
    alt: "Ink and watercolour picture: three horses race past a crowded grandstand, with the one in red ahead. At the side a clergyman in black stands on a box, shouting and holding a book",
    note: "The race, the grandstand and the angry clergyman are real, though he came a few years later. The colours are imagined.",
    about: "Gold Cup",
  },
  "story-cleeve-hill": {
    art: "cleeve-adder",
    when: "A sunny morning in spring",
    alt: "Ink and watercolour picture: a brown adder with a dark zigzag down its back lies coiled on a grassy rock. It has turned its head towards two big walking boots, and lines in the ground show the thud of each step",
    note: "The zigzag and the footsteps are real. The adder is drawn much bigger than life.",
    about: "adders",
  },
  "story-escarpment": {
    art: "cotswold-edge",
    when: "The last million years or so",
    alt: "Ink and watercolour picture: a slice through the hill shows layers of rock tipped up to a high edge. Rain falls and blocks tumble down, and a dotted line shows where the edge used to be. Two walkers and a dog stand well back, and one of them points",
    note: "The layers, the tilt and the falling rock are real. It didn't happen this fast.",
    about: "paving stone",
  },
};

// Phones keep these, so repainting means a new folder: v2, v3…
const DIR = "/images/stories/v1";
export const storyFiles = ({ art }: StoryPainting): Files => ({
  ink: `${DIR}/${art}-ink.webp`, mask: `${DIR}/${art}-mask.webp`, colour: `${DIR}/${art}-colour.webp`,
});

export function paintedStory(stories: Story[]): { story: Story; painting: StoryPainting } | null {
  for (const story of stories) {
    const painting = PAINTED[story.id];
    if (painting && !story.isHidden && story.body.includes(painting.about)) return { story, painting };
  }
  return null;
}
