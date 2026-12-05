export interface AuthUserDTO {
  username: string;
  role: string;
}

export interface LoginResponseDTO {
  token: string;
  user: AuthUserDTO;
}
