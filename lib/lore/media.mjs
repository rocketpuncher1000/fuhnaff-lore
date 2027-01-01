// Pictures and trailers for entries the wiki sync leaves without any.
//
// They are added when entries are sent to the site, not stored in Neon, so the
// daily refresh can't remove them. A picture from the wiki or from Neon wins
// over one here.

// Wiki pictures, by entry id. Most of these entries are only a voice, so they
// show something from the scene they speak in.
export const PICTURES = {
  // Shows the character
  "character/minireena":
    "https://static.wikia.nocookie.net/freddy-fazbears-pizza/images/9/9d/Minireena_UCN.png/revision/latest?cb=20180630153939",
  // In-game poster reading "MCM Stage Manager Software Presents"
  "character/stage-manager":
    "https://static.wikia.nocookie.net/freddy-fazbears-pizza/images/f/f8/T_Carnival_puppetShowPoster_01a.png/revision/latest?cb=20250727161247",
  // The First Aid level she narrates
  "character/carnival-nurse":
    "https://static.wikia.nocookie.net/freddy-fazbears-pizza/images/c/ce/T_Image_FirstAid.png/revision/latest?cb=20240106052250",
  // A room of the facility she speaks in
  "character/female-computer-voice":
    "https://static.wikia.nocookie.net/freddy-fazbears-pizza/images/3/3c/Breaker_Room.jpg/revision/latest?cb=20240703100723",
};

// YouTube videos, each on the channel of whoever made or published the work.
// Checked against YouTube's oEmbed address, which also says if embedding is off.
export const TRAILERS = {
  "movie/five-nights-at-freddys": { id: "9fJtM5z0g7M", channel: "Blumhouse", title: "Official Trailer" },
  "movie/five-nights-at-freddys-2": { id: "dSDpoobO6yM", channel: "Universal Pictures", title: "Official Trailer" },
  "game/five-nights-at-freddys": { id: "RP4UTOek0-Y", channel: "Scott Cawthon", title: "Trailer" },
  "game/five-nights-at-freddys-2": { id: "lVPONdZBh6s", channel: "Scott Cawthon", title: "Trailer" },
  "game/five-nights-at-freddys-3": { id: "hdHlIy0W4uU", channel: "Scott Cawthon", title: "Teaser Trailer" },
  "game/five-nights-at-freddys-4": { id: "A-taWymx1WI", channel: "Scott Cawthon", title: "Trailer" },
  "game/five-nights-at-freddys-sister-location": { id: "Uw4-bZkxyKQ", channel: "Scott Cawthon", title: "Trailer 1" },
  "game/freddy-fazbears-pizzeria-simulator": { id: "LtWKKPfYD1g", channel: "ClickteamLLC", title: "Coming to Switch and Xbox" },
  "game/ultimate-custom-night": { id: "Yu29v3y94rc", channel: "ClickteamLLC", title: "Console Versions" },
  "game/five-nights-at-freddys-help-wanted": { id: "x3XkLqxiTSg", channel: "Steel Wool Studios", title: "Launch Trailer" },
  "game/five-nights-at-freddys-help-wanted-curse-of-dreadbear": { id: "fgBVrMogik0", channel: "Steel Wool Studios", title: "Curse of Dreadbear!" },
  "game/five-nights-at-freddys-help-wanted-2": { id: "zYPXr38M2wk", channel: "Steel Wool Studios", title: "Flat Version Release Trailer" },
  "game/five-nights-at-freddys-security-breach": { id: "2cWaAxwB_pU", channel: "Steel Wool Studios", title: "Official Trailer" },
  "game/five-nights-at-freddys-security-breach-ruin": { id: "B9npC6YqedI", channel: "Steel Wool Studios", title: "Gameplay Trailer" },
  "game/five-nights-at-freddys-security-breach-2": { id: "vcveki-TA0c", channel: "Steel Wool Studios", title: "Can you guess? (teaser)" },
  "game/five-nights-at-freddys-secret-of-the-mimic": { id: "mNk9IBp9Iuc", channel: "Steel Wool Studios", title: "Launch Trailer" },
  "game/five-nights-at-freddys-into-the-pit": { id: "PcGQuZHZadg", channel: "Mega Cat Studios", title: "Launch Trailer" },
  "game/five-nights-at-freddys-ar-special-delivery": { id: "yxz5Lo-5ec4", channel: "Illumix Official", title: "Official Launch Trailer" },
  "game/five-nights-at-freddys-ar-special-delivery-dark-circus-encore": { id: "Ang70EcOV1w", channel: "Illumix Official", title: "Dark Circus: Encore!" },
  "game/dead-by-daylight-chapter-36-five-nights-at-freddys": { id: "FavkGCeDUO8", channel: "Dead by Daylight", title: "Launch Trailer" },
  "game/fortnite-x-five-nights-at-freddys": { id: "6N428cNrDEg", channel: "Fortnite", title: "Joins Fortnitemares 2026" },
  "game/funko-fusion-five-nights-at-freddys": { id: "IF71PqJrO0c", channel: "10:10 Games", title: "Gameplay Showcase" },
  "book/five-nights-at-freddys-the-official-movie-novel": { id: "skOlwdmlzxg", channel: "Scholastic", title: "The Official Movie Novel" },
  "place/mazercise": { id: "eEk1bCNA77s", channel: "Steel Wool Studios", title: "Welcome to Mazercise!" },
  "place/montys-gator-golf": { id: "GFgay9cgpaA", channel: "Steel Wool Studios", title: "Visit Monty's Gator Golf!" },
  "character/clean-o-vac": { id: "T4GgqFY5lIQ", channel: "Steel Wool Studios", title: "MCM Archive: Clean-O-Vac" },
  "character/nurse-dollie": { id: "N0NUgzx8n_o", channel: "Steel Wool Studios", title: "Say hello, Nurse Dollie!" },
};

export function withMedia(entries) {
  return entries.map((entry) => {
    const image = entry.image || PICTURES[entry.id];
    const trailer = entry.trailer ?? TRAILERS[entry.id];
    return { ...entry, ...(image ? { image } : {}), ...(trailer ? { trailer } : {}) };
  });
}
