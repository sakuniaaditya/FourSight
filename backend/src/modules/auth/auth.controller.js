import * as service from './auth.service.js';

export const register = async (req, res) => res.status(201).json(await service.register(req.body));
export const confirm = async (req, res) => res.json(await service.confirmRegistration(req.body));
export const login = async (req, res) => res.json(await service.login(req.body));
export const demoLogin = async (req, res) => res.json(await service.demoLogin(req.body));
export const me = async (req, res) => res.json(await service.me(req.user));
