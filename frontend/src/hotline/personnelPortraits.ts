// Explicit stable portrait assignments. Main and background characters share the same atlas format.
export type PortraitMetadata={sheet:number;tile:number;sex?:'F'|'M';age?:number;hair?:'d'|'l'|'b'|'k'|'a'|'g'|'s';glasses?:boolean};
export const portraitTiles:Readonly<Record<string,PortraitMetadata>>={
  "P-1012": {
    "sheet": 0,
    "tile": 0,
    "sex": "M",
    "age": 39,
    "hair": "l",
    "glasses": true
  },
  "P-2036": {
    "sheet": 0,
    "tile": 1,
    "sex": "F",
    "age": 30,
    "hair": "d",
    "glasses": false
  },
  "P-2045": {
    "sheet": 0,
    "tile": 2,
    "sex": "M",
    "age": 40,
    "hair": "k",
    "glasses": true
  },
  "P-2028": {
    "sheet": 0,
    "tile": 3,
    "sex": "F",
    "age": 30,
    "hair": "l",
    "glasses": false
  },
  "P-2039": {
    "sheet": 0,
    "tile": 4,
    "sex": "M",
    "age": 62,
    "hair": "g",
    "glasses": true
  },
  "P-2057": {
    "sheet": 0,
    "tile": 5,
    "sex": "M",
    "age": 30,
    "hair": "s",
    "glasses": false
  },
  "P-2084": {
    "sheet": 0,
    "tile": 6,
    "sex": "F",
    "age": 43,
    "hair": "l",
    "glasses": true
  },
  "P-2020": {
    "sheet": 0,
    "tile": 7,
    "sex": "F",
    "age": 49,
    "hair": "d",
    "glasses": false
  },
  "P-2066": {
    "sheet": 0,
    "tile": 8,
    "sex": "F",
    "age": 46,
    "hair": "b",
    "glasses": false
  },
  "P-2032": {
    "sheet": 0,
    "tile": 9,
    "sex": "F",
    "age": 63,
    "hair": "g",
    "glasses": false
  },
  "P-2023": {
    "sheet": 0,
    "tile": 10,
    "sex": "M",
    "age": 65,
    "hair": "g",
    "glasses": false
  },
  "P-2026": {
    "sheet": 0,
    "tile": 11,
    "sex": "F",
    "age": 32,
    "hair": "k",
    "glasses": true
  },
  "P-2080": {
    "sheet": 0,
    "tile": 12,
    "sex": "F",
    "age": 49,
    "hair": "d",
    "glasses": false
  },
  "P-1053": {
    "sheet": 0,
    "tile": 13
  },
  "P-2043": {
    "sheet": 0,
    "tile": 14,
    "sex": "M",
    "age": 26,
    "hair": "b",
    "glasses": false
  },
  "P-2076": {
    "sheet": 0,
    "tile": 15,
    "sex": "F",
    "age": 40,
    "hair": "d",
    "glasses": false
  },
  "P-2072": {
    "sheet": 0,
    "tile": 16,
    "sex": "F",
    "age": 29,
    "hair": "a",
    "glasses": false
  },
  "P-1047": {
    "sheet": 0,
    "tile": 17,
    "sex": "M",
    "age": 37,
    "hair": "l",
    "glasses": false
  },
  "P-2083": {
    "sheet": 0,
    "tile": 18,
    "sex": "M",
    "age": 28,
    "hair": "s",
    "glasses": false
  },
  "P-2065": {
    "sheet": 0,
    "tile": 19,
    "sex": "M",
    "age": 41,
    "hair": "k",
    "glasses": false
  },
  "P-2054": {
    "sheet": 0,
    "tile": 20,
    "sex": "F",
    "age": 47,
    "hair": "d",
    "glasses": false
  },
  "P-2044": {
    "sheet": 1,
    "tile": 0,
    "sex": "F",
    "age": 34,
    "hair": "b",
    "glasses": false
  },
  "P-2015": {
    "sheet": 1,
    "tile": 1,
    "sex": "M",
    "age": 39,
    "hair": "d",
    "glasses": false
  },
  "P-1028": {
    "sheet": 1,
    "tile": 2
  },
  "P-2049": {
    "sheet": 1,
    "tile": 3,
    "sex": "M",
    "age": 67,
    "hair": "g",
    "glasses": false
  },
  "P-2060": {
    "sheet": 1,
    "tile": 4,
    "sex": "F",
    "age": 27,
    "hair": "b",
    "glasses": false
  },
  "P-2061": {
    "sheet": 1,
    "tile": 5,
    "sex": "M",
    "age": 43,
    "hair": "d",
    "glasses": false
  },
  "P-2034": {
    "sheet": 1,
    "tile": 6,
    "sex": "F",
    "age": 32,
    "hair": "k",
    "glasses": false
  },
  "P-2050": {
    "sheet": 1,
    "tile": 7,
    "sex": "F",
    "age": 29,
    "hair": "d",
    "glasses": false
  },
  "P-2089": {
    "sheet": 1,
    "tile": 8,
    "sex": "M",
    "age": 61,
    "hair": "g",
    "glasses": true
  },
  "P-1061": {
    "sheet": 1,
    "tile": 9
  },
  "P-2062": {
    "sheet": 1,
    "tile": 10,
    "sex": "F",
    "age": 34,
    "hair": "d",
    "glasses": false
  },
  "P-2035": {
    "sheet": 1,
    "tile": 11,
    "sex": "M",
    "age": 40,
    "hair": "s",
    "glasses": false
  },
  "P-1039": {
    "sheet": 1,
    "tile": 12
  },
  "P-2047": {
    "sheet": 1,
    "tile": 13,
    "sex": "M",
    "age": 55,
    "hair": "g",
    "glasses": false
  },
  "P-2071": {
    "sheet": 1,
    "tile": 14,
    "sex": "M",
    "age": 53,
    "hair": "g",
    "glasses": true
  },
  "P-2052": {
    "sheet": 1,
    "tile": 15,
    "sex": "F",
    "age": 33,
    "hair": "k",
    "glasses": true
  },
  "P-2063": {
    "sheet": 1,
    "tile": 16,
    "sex": "M",
    "age": 28,
    "hair": "b",
    "glasses": true
  },
  "P-2006": {
    "sheet": 1,
    "tile": 17,
    "sex": "F",
    "age": 32,
    "hair": "b",
    "glasses": false
  },
  "P-2000": {
    "sheet": 1,
    "tile": 18,
    "sex": "F",
    "age": 34,
    "hair": "d",
    "glasses": false
  },
  "P-2078": {
    "sheet": 1,
    "tile": 19,
    "sex": "F",
    "age": 27,
    "hair": "b",
    "glasses": false
  },
  "P-2042": {
    "sheet": 1,
    "tile": 20,
    "sex": "F",
    "age": 33,
    "hair": "l",
    "glasses": true
  },
  "P-2030": {
    "sheet": 2,
    "tile": 0,
    "sex": "F",
    "age": 49,
    "hair": "d",
    "glasses": true
  },
  "P-2067": {
    "sheet": 2,
    "tile": 1,
    "sex": "M",
    "age": 65,
    "hair": "g",
    "glasses": false
  },
  "P-2021": {
    "sheet": 2,
    "tile": 2,
    "sex": "M",
    "age": 30,
    "hair": "s",
    "glasses": false
  },
  "P-2070": {
    "sheet": 2,
    "tile": 3,
    "sex": "F",
    "age": 35,
    "hair": "d",
    "glasses": true
  },
  "P-2029": {
    "sheet": 2,
    "tile": 4,
    "sex": "M",
    "age": 65,
    "hair": "g",
    "glasses": false
  },
  "P-1019": {
    "sheet": 2,
    "tile": 5
  },
  "P-2010": {
    "sheet": 2,
    "tile": 6,
    "sex": "F",
    "age": 44,
    "hair": "a",
    "glasses": false
  },
  "P-2011": {
    "sheet": 2,
    "tile": 7,
    "sex": "M",
    "age": 58,
    "hair": "g",
    "glasses": false
  },
  "P-2075": {
    "sheet": 2,
    "tile": 8,
    "sex": "M",
    "age": 27,
    "hair": "d",
    "glasses": false
  },
  "P-2033": {
    "sheet": 2,
    "tile": 9,
    "sex": "M",
    "age": 35,
    "hair": "l",
    "glasses": false
  },
  "P-2058": {
    "sheet": 2,
    "tile": 10,
    "sex": "F",
    "age": 30,
    "hair": "d",
    "glasses": false
  },
  "P-2025": {
    "sheet": 2,
    "tile": 11,
    "sex": "M",
    "age": 27,
    "hair": "d",
    "glasses": false
  },
  "P-2056": {
    "sheet": 2,
    "tile": 12,
    "sex": "F",
    "age": 56,
    "hair": "g",
    "glasses": true
  },
  "P-2007": {
    "sheet": 2,
    "tile": 13,
    "sex": "M",
    "age": 28,
    "hair": "s",
    "glasses": false
  },
  "P-2008": {
    "sheet": 2,
    "tile": 14,
    "sex": "F",
    "age": 34,
    "hair": "d",
    "glasses": false
  },
  "P-2013": {
    "sheet": 2,
    "tile": 15,
    "sex": "M",
    "age": 34,
    "hair": "k",
    "glasses": true
  },
  "P-2003": {
    "sheet": 2,
    "tile": 16,
    "sex": "M",
    "age": 26,
    "hair": "b",
    "glasses": false
  },
  "P-2046": {
    "sheet": 2,
    "tile": 17,
    "sex": "F",
    "age": 55,
    "hair": "g",
    "glasses": false
  },
  "P-2031": {
    "sheet": 2,
    "tile": 18,
    "sex": "M",
    "age": 34,
    "hair": "k",
    "glasses": false
  },
  "P-2082": {
    "sheet": 2,
    "tile": 19,
    "sex": "F",
    "age": 30,
    "hair": "d",
    "glasses": false
  },
  "P-2005": {
    "sheet": 2,
    "tile": 20,
    "sex": "M",
    "age": 49,
    "hair": "g",
    "glasses": false
  },
  "P-2048": {
    "sheet": 3,
    "tile": 0,
    "sex": "F",
    "age": 32,
    "hair": "a",
    "glasses": false
  },
  "P-2002": {
    "sheet": 3,
    "tile": 1,
    "sex": "F",
    "age": 59,
    "hair": "g",
    "glasses": false
  },
  "P-2087": {
    "sheet": 3,
    "tile": 2,
    "sex": "M",
    "age": 38,
    "hair": "k",
    "glasses": false
  },
  "P-2012": {
    "sheet": 3,
    "tile": 3,
    "sex": "F",
    "age": 42,
    "hair": "d",
    "glasses": false
  },
  "P-2038": {
    "sheet": 3,
    "tile": 4,
    "sex": "F",
    "age": 54,
    "hair": "b",
    "glasses": false
  },
  "P-2073": {
    "sheet": 3,
    "tile": 5,
    "sex": "M",
    "age": 30,
    "hair": "l",
    "glasses": false
  },
  "P-2074": {
    "sheet": 3,
    "tile": 6,
    "sex": "F",
    "age": 62,
    "hair": "g",
    "glasses": true
  },
  "P-2018": {
    "sheet": 3,
    "tile": 7,
    "sex": "F",
    "age": 28,
    "hair": "b",
    "glasses": false
  },
  "P-2069": {
    "sheet": 3,
    "tile": 8,
    "sex": "M",
    "age": 43,
    "hair": "l",
    "glasses": false
  },
  "P-2017": {
    "sheet": 3,
    "tile": 9,
    "sex": "M",
    "age": 33,
    "hair": "k",
    "glasses": false
  },
  "P-2024": {
    "sheet": 3,
    "tile": 10,
    "sex": "F",
    "age": 29,
    "hair": "d",
    "glasses": false
  },
  "P-2053": {
    "sheet": 3,
    "tile": 11,
    "sex": "M",
    "age": 28,
    "hair": "d",
    "glasses": false
  },
  "P-2055": {
    "sheet": 3,
    "tile": 12,
    "sex": "M",
    "age": 46,
    "hair": "d",
    "glasses": true
  },
  "P-2001": {
    "sheet": 3,
    "tile": 13,
    "sex": "M",
    "age": 43,
    "hair": "d",
    "glasses": false
  },
  "P-2037": {
    "sheet": 3,
    "tile": 14,
    "sex": "M",
    "age": 50,
    "hair": "g",
    "glasses": false
  },
  "P-2068": {
    "sheet": 3,
    "tile": 15,
    "sex": "F",
    "age": 33,
    "hair": "d",
    "glasses": false
  },
  "P-2077": {
    "sheet": 3,
    "tile": 16,
    "sex": "M",
    "age": 63,
    "hair": "g",
    "glasses": true
  },
  "P-1074": {
    "sheet": 3,
    "tile": 17
  },
  "P-2004": {
    "sheet": 3,
    "tile": 18,
    "sex": "F",
    "age": 33,
    "hair": "d",
    "glasses": true
  },
  "P-2019": {
    "sheet": 3,
    "tile": 19,
    "sex": "M",
    "age": 61,
    "hair": "g",
    "glasses": true
  },
  "P-1082": {
    "sheet": 3,
    "tile": 20,
    "sex": "F",
    "age": 30,
    "hair": "d",
    "glasses": false
  },
  "P-2040": {
    "sheet": 4,
    "tile": 0,
    "sex": "F",
    "age": 41,
    "hair": "a",
    "glasses": false
  },
  "P-2086": {
    "sheet": 4,
    "tile": 1,
    "sex": "F",
    "age": 31,
    "hair": "l",
    "glasses": false
  },
  "P-2041": {
    "sheet": 4,
    "tile": 2,
    "sex": "M",
    "age": 42,
    "hair": "d",
    "glasses": false
  },
  "P-2081": {
    "sheet": 4,
    "tile": 3,
    "sex": "M",
    "age": 57,
    "hair": "g",
    "glasses": false
  },
  "P-2079": {
    "sheet": 4,
    "tile": 4,
    "sex": "M",
    "age": 42,
    "hair": "d",
    "glasses": false
  },
  "investigator-cross": {
    "sheet": 4,
    "tile": 5
  },
  "P-2027": {
    "sheet": 4,
    "tile": 6,
    "sex": "M",
    "age": 48,
    "hair": "d",
    "glasses": true
  },
  "P-2016": {
    "sheet": 4,
    "tile": 7,
    "sex": "F",
    "age": 36,
    "hair": "d",
    "glasses": false
  },
  "P-2014": {
    "sheet": 4,
    "tile": 8,
    "sex": "F",
    "age": 57,
    "hair": "b",
    "glasses": true
  },
  "P-1036": {
    "sheet": 4,
    "tile": 9
  },
  "P-2051": {
    "sheet": 4,
    "tile": 10,
    "sex": "M",
    "age": 60,
    "hair": "g",
    "glasses": false
  },
  "P-2088": {
    "sheet": 4,
    "tile": 11,
    "sex": "F",
    "age": 54,
    "hair": "k",
    "glasses": true
  },
  "P-2022": {
    "sheet": 4,
    "tile": 12,
    "sex": "F",
    "age": 43,
    "hair": "b",
    "glasses": false
  },
  "P-2085": {
    "sheet": 4,
    "tile": 13,
    "sex": "M",
    "age": 59,
    "hair": "g",
    "glasses": false
  },
  "P-2059": {
    "sheet": 4,
    "tile": 14,
    "sex": "M",
    "age": 65,
    "hair": "g",
    "glasses": true
  },
  "P-2009": {
    "sheet": 4,
    "tile": 15,
    "sex": "M",
    "age": 47,
    "hair": "d",
    "glasses": true
  },
  "P-2064": {
    "sheet": 4,
    "tile": 16,
    "sex": "F",
    "age": 61,
    "hair": "g",
    "glasses": false
  }
};
export const PORTRAIT_COLUMNS=7, PORTRAIT_ROWS=3, PORTRAIT_SIZE=112;
