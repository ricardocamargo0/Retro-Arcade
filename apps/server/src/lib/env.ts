/**
 * RESPONSABILIDADE: Carregamento do ambiente. Localiza o arquivo .env da raiz para o processo da API.
 */

import dotenv from 'dotenv'
import { fileURLToPath } from 'node:url'

const rootEnvPath = fileURLToPath(new URL('../../../../.env', import.meta.url))
dotenv.config({ path: rootEnvPath })
