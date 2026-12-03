declare global {
  namespace Express {
    interface Request {
      uid?: string;
      isPro?: boolean;
    }
  }
}

export {};
