export type MonthName = keyof typeof MonthType;
export enum MonthType { Abadius, Calistril, Pharast, Gozran, Desnus, Sarenith, Erastus, Arodus, Rova, Lamashan, Neth, Kuthona }
export const Months = ["Abadius", "Calistril", "Pharast", "Gozran", "Desnus", "Sarenith", "Erastus", "Arodus", "Rova", "Lamashan", "Neth", "Kuthona"] as const;

export type DayName = keyof typeof DayType;
export enum DayType { Firstday, Seconday, Thirday, Fourthday, Fifthday, Sixthday, Seventhday }
export const Days = ["Firstday", "Seconday", "Thirday", "Fourthday", "Fifthday", "Sixthday", "Seventhday"] as const;