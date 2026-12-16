export class AppError extends Error {
  constructor(
    public statusCode: number,
    public code: string,
    public fields?: Record<string, string>,
  ) {
    super(code);
  }
}
