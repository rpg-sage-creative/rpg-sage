
/** Represents a textbox of an extracted PDF. */
export type TextField = { name:string; pageIndex:number; value:string; };

/** Represents a checkbox of an extracted PDF. */
export type CheckField = { name:string; pageIndex:number; checked:boolean; };

/** Represents a textbox or checkbox of an extracted PDF. */
export type Field = TextField | CheckField;

export type FieldJson = {
	id?: { Id: string; };
	T?: { Name: string; };
	V?: string;
};

export type BoxsetJson = {
	boxes: {
		id?: { Id:string; };
		T?: { Name:string; };
		checked?: boolean;
	}[];
};

export type TextJson = {
	R?: {
		T: string;
	}[];
}

/** Represents a page of an extracted PDF. */
export type PageJson = {
	Fields: FieldJson[];
	Boxsets: BoxsetJson[];
	Texts: TextJson[];
};

/** Represents the JSON extracted from a PDF. */
export type PdfJson = {
	Meta?: {
		Title?: string;
	};
	Pages: PageJson[];
};

/** Payload accepted by the pdf AppServer: the url of a pdf to parse. */
export type PdfParsePayload = { url:string };

/** Error envelope returned by the pdf AppServer when a pdf cannot be parsed. */
export type PdfParseError = { error:string };
