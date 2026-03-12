#!/usr/bin/env bash
set -euo pipefail

# VoviProg - Installation Script
# Vovinam Viet Vo Dao educational application
# Created by Gwenviet

REPO_URL="https://github.com/teamstartytb-art/voviprog"
APP_DIR="${VOVIPROG_DIR:-$HOME/.voviprog}"
SERVER_PORT="${VOVIPROG_PORT:-8080}"

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
BOLD='\033[1m'
NC='\033[0m'

info()    { echo -e "${BLUE}[INFO]${NC}  $*"; }
success() { echo -e "${GREEN}[OK]${NC}    $*"; }
warn()    { echo -e "${YELLOW}[WARN]${NC}  $*"; }
error()   { echo -e "${RED}[ERROR]${NC} $*" >&2; exit 1; }

banner() {
  echo -e "${BOLD}"
  echo "  ██╗   ██╗ ██████╗ ██╗   ██╗██╗██████╗ ██████╗  ██████╗  ██████╗ "
  echo "  ██║   ██║██╔═══██╗██║   ██║██║██╔══██╗██╔══██╗██╔═══██╗██╔════╝ "
  echo "  ██║   ██║██║   ██║██║   ██║██║██████╔╝██████╔╝██║   ██║██║  ███╗"
  echo "  ╚██╗ ██╔╝██║   ██║╚██╗ ██╔╝██║██╔═══╝ ██╔══██╗██║   ██║██║   ██║"
  echo "   ╚████╔╝ ╚██████╔╝ ╚████╔╝ ██║██║     ██║  ██║╚██████╔╝╚██████╔╝"
  echo "    ╚═══╝   ╚═════╝   ╚═══╝  ╚═╝╚═╝     ╚═╝  ╚═╝ ╚═════╝  ╚═════╝ "
  echo -e "${NC}"
  echo -e "  ${BLUE}Vovinam Viet Vo Dao — Application éducative${NC}"
  echo -e "  ${BLUE}Créé par Gwenviet${NC}"
  echo ""
}

check_command() {
  command -v "$1" &>/dev/null
}

require_command() {
  if ! check_command "$1"; then
    error "Commande requise introuvable: '$1'. Veuillez l'installer avant de continuer."
  fi
}

detect_os() {
  case "$(uname -s)" in
    Linux*)   echo "linux" ;;
    Darwin*)  echo "macos" ;;
    CYGWIN*|MINGW*|MSYS*) echo "windows" ;;
    *)        echo "unknown" ;;
  esac
}

install_serve() {
  if check_command npx; then
    return 0
  fi
  if check_command python3; then
    return 0
  fi
  if check_command python; then
    return 0
  fi
  warn "Aucun serveur local détecté (npx/python). Ouvrez index.html directement dans votre navigateur."
  return 1
}

clone_or_update() {
  if [ -d "$APP_DIR/.git" ]; then
    info "Mise à jour de VoviProg dans $APP_DIR ..."
    git -C "$APP_DIR" pull --ff-only origin main || {
      warn "Impossible de mettre à jour automatiquement. Vérifiez votre connexion ou les conflits locaux."
    }
  else
    info "Téléchargement de VoviProg dans $APP_DIR ..."
    require_command git
    git clone --depth 1 "$REPO_URL" "$APP_DIR"
  fi
}

launch_server() {
  local dir="$1"
  info "Démarrage du serveur local sur http://localhost:${SERVER_PORT} ..."
  if check_command npx; then
    npx --yes serve -l "$SERVER_PORT" "$dir"
  elif check_command python3; then
    python3 -m http.server "$SERVER_PORT" --directory "$dir"
  elif check_command python; then
    (cd "$dir" && python -m SimpleHTTPServer "$SERVER_PORT")
  else
    success "VoviProg installé dans $dir"
    info "Ouvrez $dir/index.html dans votre navigateur pour lancer l'application."
  fi
}

main() {
  banner

  local os
  os="$(detect_os)"
  info "Système détecté : $os"

  # Clone or update the app
  clone_or_update

  success "VoviProg installé dans $APP_DIR"
  echo ""
  echo -e "  ${BOLD}Pour lancer l'application :${NC}"
  echo -e "    ${GREEN}cd $APP_DIR && bash install.sh --serve${NC}"
  echo -e "  ou ouvrez directement : ${GREEN}$APP_DIR/index.html${NC}"
  echo ""

  # If --serve flag passed, start a local server
  if [[ "${1:-}" == "--serve" ]]; then
    install_serve
    launch_server "$APP_DIR"
  fi
}

main "$@"
