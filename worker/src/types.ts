export type ApiJobRecord = {
  inputKey: string;
  params?: {
    width?: number;
    height?: number;
    forceFail?: boolean;
  };
};
