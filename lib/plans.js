// Preserve legacy plans. Quotes never activate access.
export const catalog={
  tiers:[
    ['Starter',5,'Personal websites',1,'25,000'],
    ['Pro',10,'Growing publishers',15,'750,000'],
    ['Agency',20,'Multiple client websites',50,'2 million']
  ],
  rates:{1:100,12:95,24:90,36:80}
};
export const limits={Trial:10,Plus:5,Studio:50,...Object.fromEntries(catalog.tiers.map(([name,,,maps])=>[name,maps]))};
