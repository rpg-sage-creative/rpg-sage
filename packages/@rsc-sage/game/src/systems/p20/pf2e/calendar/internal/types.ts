export type MonthName = keyof typeof MonthType;
export enum MonthType { Abadius, Calistril, Pharast, Gozran, Desnus, Sarenith, Erastus, Arodus, Rova, Lamashan, Neth, Kuthona }
export const Months = ["Abadius", "Calistril", "Pharast", "Gozran", "Desnus", "Sarenith", "Erastus", "Arodus", "Rova", "Lamashan", "Neth", "Kuthona"] as const;

export type DayName = keyof typeof DayType;
export enum DayType { Sunday, Moonday, Toilday, Wealday, Oathday, Fireday, Starday }
export const Days = ["Sunday", "Moonday", "Toilday", "Wealday", "Oathday", "Fireday", "Starday"] as const;