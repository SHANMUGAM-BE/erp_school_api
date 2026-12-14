export class SchoolNotFoundError extends Error {
  constructor() {
    super("School not found.");
    this.name = "SchoolNotFoundError";
  }
}
