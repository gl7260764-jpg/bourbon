/**
 * Editorial copy for each shop category, keyed by category slug.
 *
 * Categories themselves live in the database (the admin can add one), but
 * this copy lives in code, like the blog and the visit pages. A category with
 * no entry here still works: its page simply has no guide under the bottles.
 * If a category's slug changes in the admin, move its entry to the new key.
 *
 * - `summary` is shown on /collection and used as the meta description when
 *   the category has no description of its own. Keep it under 155 characters.
 * - `heading` and `paragraphs` are the guide under the bottles on the
 *   category page.
 *
 * These are statements of fact to customers. Keep them to what is documented
 * about each brand, and to what is true of this shop; check them again
 * whenever a product line changes.
 */
export interface CategoryGuide {
  summary: string;
  heading: string;
  paragraphs: string[];
}

const GUIDES: Record<string, CategoryGuide> = {
  bourbon: {
    summary:
      "Kentucky straight bourbon, from single barrels to barrel-proof bottlings: at least 51% corn, aged in new charred American oak.",
    heading: "About Kentucky straight bourbon",
    paragraphs: [
      "Bourbon is America's native spirit, and the rules behind the name are strict. It must be made in the United States from a mash of at least 51% corn, distilled to no more than 160 proof, aged in new charred oak containers that it enters at no more than 125 proof, and bottled at 80 proof or higher. Nothing may be added except water. Straight bourbon has spent at least two years in those barrels, and any straight bourbon younger than four years must state its age on the label.",
      "Kentucky makes the large majority of the world's bourbon. Hot summers and cold winters push the spirit in and out of the charred oak, and that is where most of its colour and flavour comes from: caramel, vanilla, baking spice and toasted wood.",
      "Much of this collection is single barrel or barrel proof. A single barrel bottle comes from one cask, so two bottles with the same label can taste noticeably different; Blanton's, introduced in 1984, was the first bourbon sold that way. Small batch means a blend of a limited number of selected barrels, though the law sets no size. Barrel proof, or cask strength, is bottled without being cut with water, so expect a higher proof and a fuller, hotter sip.",
      "New to higher-proof bourbon? Start around 90 to 100 proof and add a few drops of water to open it up. Each bottle's proof and age are on its product page, and bottles marked Allocated reach us in small numbers, so they rarely stay long.",
    ],
  },

  "eagle-rare": {
    summary:
      "Eagle Rare from Buffalo Trace: the 10 Year that sells out on most shelves, the 17 Year Antique Collection release and Double Eagle Very Rare.",
    heading: "About Eagle Rare",
    paragraphs: [
      "Eagle Rare first appeared in 1975, introduced by Seagram as a 10-year-old, 101-proof bourbon. Sazerac bought the brand in 1989, and it is now distilled and aged at Buffalo Trace Distillery in Frankfort, Kentucky.",
      "The 10 Year is bottled at 90 proof and is the expression most people know: an approachable, oak-led bourbon with notes of toffee, orange peel, honey and leather. Its suggested retail price is modest, but demand far outstrips supply, so most stores receive only a few bottles at a time.",
      "Eagle Rare 17 Year belongs to the Buffalo Trace Antique Collection, which is released once a year in the fall. It spends at least seventeen years in oak and is bottled at 101 proof, deep and dry with a long, woody finish.",
      "Double Eagle Very Rare sits at the top of the line: a 20-year-old bourbon released in small numbers in a hand-blown crystal decanter. At that age a large share of each barrel has been lost to evaporation, the angels' share, which is part of why so few bottles exist.",
      "Where to start: the 10 Year, which is also a fine base for a Manhattan or an Old Fashioned. The older bottles are for sipping. Try them neat first, then with a drop of water.",
    ],
  },

  "eh-taylor": {
    summary:
      "Colonel E.H. Taylor, Jr. bourbon from Buffalo Trace, named for the man behind the Bottled-in-Bond Act: Small Batch, Single Barrel and uncut Barrel Proof.",
    heading: "About Colonel E.H. Taylor, Jr.",
    paragraphs: [
      "Colonel Edmund Haynes Taylor Jr. (1830–1923) was one of the founding figures of the bourbon business. He owned the O.F.C. distillery on the site that is now Buffalo Trace, and he campaigned for the Bottled-in-Bond Act of 1897, the first federal guarantee that a bottle held genuine, unadulterated whiskey.",
      "Buffalo Trace revived his name in 2011 with a range built around that law. Bottled-in-bond whiskey is the product of one distillery and one distilling season, aged at least four years in a federally bonded warehouse and bottled at exactly 100 proof. The Small Batch and the Single Barrel both meet that standard.",
      "The Small Batch is the place to start: a blend of a few barrels, with caramel, butterscotch and a little black pepper. The Single Barrel comes from one cask, so each bottle is slightly different. The Barrel Proof is neither cut with water nor filtered, and is released in batches, usually well above 120 proof: rich and intense, and best with a splash of water.",
      "Taylor is a rye-recipe bourbon, so next to the wheated Weller and Van Winkle bottles it is drier, spicier and more structured. All three expressions are allocated, so what is available changes from week to week.",
    ],
  },

  "limited-edition": {
    summary:
      "Annual and limited releases: the Buffalo Trace Antique Collection, Stagg, King of Kentucky and Blood Oath. Each year's bottling is different.",
    heading: "About limited and annual releases",
    paragraphs: [
      "Some bourbons are made in a fixed quantity each year and are never repeated exactly. Each release has its own age, proof and character, and once a year's bottles are gone, they are gone.",
      "The best known is the Buffalo Trace Antique Collection, released each fall: George T. Stagg, William Larue Weller, Thomas H. Handy Sazerac, Eagle Rare 17 Year and Sazerac 18 Year. The barrel-proof members are bottled uncut and unfiltered, which is why George T. Stagg is often bottled at over 130 proof.",
      "Stagg, sold as Stagg Jr. until 2022, is the younger and more often released sibling of George T. Stagg, and is also bottled at barrel proof. King of Kentucky is Brown-Forman's single-barrel, barrel-proof bourbon, released once a year in very small numbers. Blood Oath is an annual \"Pact\" from Lux Row Distillers: a blend of bourbons, often with one finished in another kind of cask, and different every year.",
      "Check the proof before you pour. Many of these bottles are well above 120 proof and reward a few drops of water. Each bottle's age and proof are on its product page.",
    ],
  },

  pappy: {
    summary:
      "The Van Winkle bourbons: Old Rip Van Winkle 10, Special Reserve 12 Lot B and Pappy Van Winkle 15, 20 and 23 Year. Released once a year.",
    heading: "About Pappy Van Winkle",
    paragraphs: [
      "Julian \"Pappy\" Van Winkle Sr. (1874–1965) began as a whiskey salesman in Louisville and in 1935 opened the Stitzel-Weller Distillery, where he made his name with wheated bourbon. Wheat replaces rye as the secondary grain, which gives a softer, sweeter whiskey.",
      "His grandson, Julian Van Winkle III, runs the family brand today. Since 2002 the bourbons have been distilled and aged at Buffalo Trace Distillery in Frankfort, Kentucky, under a joint venture with the family, still to a wheated recipe.",
      "The range runs from Old Rip Van Winkle 10 Year at 107 proof and Van Winkle Special Reserve 12 Year \"Lot B\" at 90.4 proof to the Pappy Van Winkle Family Reserve 15 Year at 107 proof, the 20 Year at 90.4 proof and the 23 Year at 95.6 proof.",
      "Every expression is released once a year, usually in the fall, and the whole release is small next to the demand. That is why Pappy is allocated at every store that carries it, and why prices for it run far above the suggested retail price.",
      "Choosing one: the 10 Year is the boldest at 107 proof, Lot B the gentlest, and the 15 Year a balance of age and strength that many collectors favour. The 20 and 23 Year are for special occasions and serious collections. Older isn't automatically better, but at those ages the oak leads.",
    ],
  },

  rye: {
    summary:
      "Straight rye whiskey: at least 51% rye, spicier and drier than bourbon, and the original whiskey of the Manhattan and the Sazerac.",
    heading: "About rye whiskey",
    paragraphs: [
      "Rye whiskey follows the same rules as bourbon with one change to the grain: the mash must be at least 51% rye instead of corn. It is still aged in new charred oak and bottled at 80 proof or more, and straight rye has spent at least two years in the barrel.",
      "That grain changes the flavour. Where corn gives bourbon its sweetness, rye brings black pepper, baking spice, mint and a drier finish. Rye was America's dominant whiskey before Prohibition, especially in Pennsylvania and Maryland, and it has come back strongly in the last twenty years.",
      "Styles vary with how much rye is in the mash. Many Kentucky ryes are made close to the 51% minimum, with plenty of corn, so they keep some of bourbon's sweetness. Ryes made with 90% rye or more are drier and more herbal.",
      "Thomas H. Handy Sazerac is the rye in the Buffalo Trace Antique Collection, released once a year in the fall. It is bottled uncut and unfiltered, usually well over 120 proof, and named for Thomas H. Handy, the New Orleans bar owner associated with the Sazerac cocktail.",
      "How to drink it: rye is the original whiskey of the Manhattan and the Sazerac. A barrel-proof rye is best sipped neat or with a few drops of water first; if it goes into a stirred drink, use a little less than the recipe calls for and let it lead.",
    ],
  },

  weller: {
    summary:
      "Weller wheated bourbon from Buffalo Trace, softer and sweeter than rye-recipe bourbon: the 12 Year, Full Proof, Single Barrel, C.Y.P.B. and more.",
    heading: "About Weller wheated bourbon",
    paragraphs: [
      "Most bourbon uses rye as the secondary grain after corn. Weller uses wheat instead, and that one change makes a softer, rounder whiskey, with more bread, caramel and honey and less pepper. William Larue Weller, a Louisville distiller born in 1825, is credited with being among the first to make bourbon this way.",
      "The Weller bourbons are now made at Buffalo Trace Distillery in Frankfort, Kentucky, to a wheated mash bill widely reported to be the one used for the Van Winkle bourbons. That family resemblance is a large part of why Weller is so hard to find.",
      "Weller 12 Year is the classic: twelve years old, 90 proof and gentle enough to sip neat. Weller Full Proof is bottled at 114 proof, the proof at which it entered the barrel, and is not chill filtered. Weller Single Barrel comes from one cask at 97 proof. Weller C.Y.P.B., short for Craft Your Perfect Bourbon, was designed from fans' votes: wheated, eight years old and 95 proof.",
      "William Larue Weller is the brand's release in the Buffalo Trace Antique Collection, once a year in the fall: uncut, unfiltered and usually bottled well above 120 proof, it is among the most sought-after bourbons of each year.",
      "Where to start: the 12 Year for easy sipping, Full Proof if you want more weight, and the Single Barrel or William Larue Weller to see how far the recipe can go.",
    ],
  },
};

export function categoryGuide(slug: string): CategoryGuide | null {
  return GUIDES[slug] ?? null;
}

/** The category's own description if the admin wrote one, else the guide's summary. */
export function categoryBlurb(cat: { slug: string; description: string | null }): string | null {
  return cat.description ?? categoryGuide(cat.slug)?.summary ?? null;
}
