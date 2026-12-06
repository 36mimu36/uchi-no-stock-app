export type ReceiptLine = {
  name: string;
  quantity: number;
  unit: string;
  price: number | null;
};

export type ReceiptParseResult = {
  store: string | null;
  purchasedAt: string | null;
  lines: ReceiptLine[];
};

export type ReceiptJob = {
  id: string;
  householdId: string;
  result: ReceiptParseResult;
  previewDataUrl: string | null;
  createdAt: number;
};
