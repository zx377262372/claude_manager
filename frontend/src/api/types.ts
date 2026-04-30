// Type definitions for Claude Manager

export interface Provider {
  id: number;
  name: string;
  cli_command: string;
  working_directory: string;
  arguments: string[] | null;
  environment_vars: Record<string, string> | null;
  model: string | null;
  is_enabled: boolean;
  has_api_key: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProviderForm {
  name: string;
  cli_command: string;
  working_directory: string;
  arguments: string[];
  environment_vars: Record<string, string>;
  model: string;
  api_key: string;
  is_enabled: boolean;
}

export interface Instance {
  id: number;
  config_id: number;
  config_name: string;
  cli_command: string;
  status: 'running' | 'stopped' | 'error';
  pid: number | null;
  started_at: string | null;
  stopped_at: string | null;
  exit_code: number | null;
  created_at: string;
}

export interface LogEntry {
  id: number;
  level: 'info' | 'warn' | 'error';
  message: string;
  timestamp: string;
}

export interface DiscoveredConfig {
  id: number;
  source_type: string;
  source_path: string;
  source_hash: string;
  proposed_name: string;
  proposed_cli_command: string;
  proposed_working_directory: string;
  proposed_model: string | null;
  proposed_api_key: string | null;
  proposed_environment_vars: Record<string, string> | null;
  proposed_arguments: string[] | null;
  status: string;
  imported_provider_id: number | null;
  created_at: string;
  updated_at: string;
}
