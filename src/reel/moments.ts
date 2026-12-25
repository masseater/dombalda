import { moment } from "./cut.ts";

const LONG = "gyu,mochi,shiitake,ebi,hamaguri,negi";

export const MOMENTS = {
  clashes: [
    moment(5017, "negi,mochi,gyu,kani,shiitake,ebi", 3537, [12, 26]),
    moment(5010, LONG, 3039, [-25, 9]),
    moment(5000, "shiitake,hamaguri,gyu,negi,kani,ebi", 11368, [-9, -33]),
    moment(5004, "shiitake,mochi,hamaguri,gyu,ebi,negi", 5228, [-19, 7]),
  ],
  dye: moment(5010, LONG, 1500, [0, 0]),
  price: moment(5017, "negi,mochi,gyu,kani,shiitake,ebi", 13500, [30, 23], 2),
  lift: moment(5017, "negi,mochi,gyu,kani,shiitake,ebi", 13898, [30, 23], 2),
  brawl: moment(5010, LONG, 14430, [-6, 15]),
  ladle: moment(5012, "shiitake,ebi,gyu,negi,tofu,kani", 13708, [-46, 0]),
  shime: moment(5010, LONG, 14492, [0, 0]),
  fights: [
    moment(5018, "gyu,hamaguri,shiitake,ebi,mochi,tofu", 1293, [37, 12]),
    moment(5013, "negi,mochi,kani,shiitake,tofu,gyu", 6657, [19, -25]),
    moment(5000, "shiitake,hamaguri,gyu,negi,kani,ebi", 14574, [-30, 26]),
    moment(5014, "tofu,mochi,kani,hamaguri,ebi,gyu", 11190, [-37, 15]),
    moment(5020, "shiitake,ebi,gyu,kani,hamaguri,mochi", 10470, [-30, 20]),
    moment(5014, "tofu,mochi,kani,hamaguri,ebi,gyu", 11715, [46, 4]),
    moment(5013, "negi,mochi,kani,shiitake,tofu,gyu", 6690, [20, -23]),
    moment(5001, "shiitake,mochi,hamaguri,tofu,ebi,kani", 6457, [-19, 25]),
  ],
  melt: moment(5022, "negi,tofu,hamaguri,gyu,mochi,shiitake", 12518, [-46, 0]),
} as const;
