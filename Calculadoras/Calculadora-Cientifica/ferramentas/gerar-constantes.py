"""Gera js/dados-constantes.js a partir da tabela CODATA 2022 do NIST, que vem no pacote scipy (1.15 ou mais novo).

Só para refazer os dados: a página não precisa disto. Uso: python ferramentas/gerar-constantes.py
Os códigos são permanentes. Constante nova ganha o próximo número; nunca troque nem reaproveite um código.
"""
import json
import pathlib
from decimal import Decimal, getcontext

from scipy.constants import _codata

getcontext().prec = 40
D = Decimal
PI = D("3.141592653589793238462643383279502884197")
h, q, k, NA, c = D("6.62607015e-34"), D("1.602176634e-19"), D("1.380649e-23"), D("6.02214076e23"), D(299792458)
R, T0, atm = NA * k, D("273.15"), D(101325)

# código, símbolo em LaTeX, nome, unidade, grupo, nome na tabela do NIST ou None, valor exato quando a definição o dá
LISTA = [
    ("01", "N_A", "Constante de Avogadro", "mol⁻¹", "Química", "Avogadro constant", NA),
    ("02", "R", "Constante dos gases", "J mol⁻¹ K⁻¹", "Química", "molar gas constant", R),
    ("03", "R", "Constante dos gases, em L atm", "L atm mol⁻¹ K⁻¹", "Química", None, R * 1000 / atm),
    ("04", "F", "Constante de Faraday", "C mol⁻¹", "Química", "Faraday constant", NA * q),
    ("05", "k_B", "Constante de Boltzmann", "J K⁻¹", "Química", "Boltzmann constant", k),
    ("06", "V_m", "Volume molar do gás ideal (273,15 K; 1 atm)", "m³ mol⁻¹", "Química", "molar volume of ideal gas (273.15 K, 101.325 kPa)", R * T0 / atm),
    ("07", "V_m", "Volume molar do gás ideal (273,15 K; 1 bar)", "m³ mol⁻¹", "Química", "molar volume of ideal gas (273.15 K, 100 kPa)", R * T0 / 100000),
    ("08", "T_0", "Zero grau Celsius em kelvin", "K", "Química", None, T0),
    ("09", r"\mathrm{atm}", "Atmosfera padrão", "Pa", "Química", "standard atmosphere", atm),
    ("10", "u", "Unidade de massa atômica", "kg", "Química", "atomic mass constant", None),
    ("11", "h", "Constante de Planck", "J s", "Universais", "Planck constant", h),
    ("12", r"\hbar", "Constante de Planck reduzida, h/2π", "J s", "Universais", "reduced Planck constant", h / (2 * PI)),
    ("13", "c", "Velocidade da luz no vácuo", "m s⁻¹", "Universais", "speed of light in vacuum", c),
    ("14", "q_e", "Carga elementar (e)", "C", "Universais", "elementary charge", q),
    ("15", "G", "Constante da gravitação", "m³ kg⁻¹ s⁻²", "Universais", "Newtonian constant of gravitation", None),
    ("16", "g", "Aceleração da gravidade padrão", "m s⁻²", "Universais", "standard acceleration of gravity", D("9.80665")),
    ("17", r"\varepsilon_0", "Permissividade elétrica do vácuo", "F m⁻¹", "Universais", "vacuum electric permittivity", None),
    ("18", r"\mu_0", "Permeabilidade magnética do vácuo", "N A⁻²", "Universais", "vacuum mag. permeability", None),
    ("19", r"\sigma", "Constante de Stefan-Boltzmann", "W m⁻² K⁻⁴", "Universais", "Stefan-Boltzmann constant", 2 * PI ** 5 * k ** 4 / (15 * h ** 3 * c ** 2)),
    ("20", r"\mathrm{eV}", "Elétron-volt", "J", "Universais", "electron volt", q),
    ("21", "m_e", "Massa do elétron", "kg", "Átomo", "electron mass", None),
    ("22", "m_p", "Massa do próton", "kg", "Átomo", "proton mass", None),
    ("23", "m_n", "Massa do nêutron", "kg", "Átomo", "neutron mass", None),
    ("24", "a_0", "Raio de Bohr", "m", "Átomo", "Bohr radius", None),
    ("25", r"R_\infty", "Constante de Rydberg", "m⁻¹", "Átomo", "Rydberg constant", None),
    ("26", r"E_R", "Energia de Rydberg, h·c·R∞", "eV", "Átomo", "Rydberg constant times hc in eV", None),
    ("27", "E_h", "Energia de Hartree", "J", "Átomo", "Hartree energy", None),
    ("28", r"\alpha", "Constante de estrutura fina", "", "Átomo", "fine-structure constant", None),
    ("29", r"\mu_B", "Magnéton de Bohr", "J T⁻¹", "RMN e magnetismo", "Bohr magneton", None),
    ("30", r"\mu_N", "Magnéton nuclear", "J T⁻¹", "RMN e magnetismo", "nuclear magneton", None),
    ("31", r"\gamma_H", "Razão giromagnética do ¹H", "s⁻¹ T⁻¹", "RMN e magnetismo", "proton gyromag. ratio", None),
    ("32", r"\bar\gamma_H", "Razão giromagnética do ¹H, γ/2π", "MHz T⁻¹", "RMN e magnetismo", "proton gyromag. ratio in MHz/T", None),
    ("33", r"\bar\gamma'_H", "γ/2π do ¹H blindado, em água a 25 °C", "MHz T⁻¹", "RMN e magnetismo", "shielded proton gyromag. ratio in MHz/T", None),
    ("34", r"\mu_p", "Momento magnético do próton", "J T⁻¹", "RMN e magnetismo", "proton mag. mom.", None),
    ("35", r"\gamma_e", "Razão giromagnética do elétron", "s⁻¹ T⁻¹", "RMN e magnetismo", "electron gyromag. ratio", None),
    ("36", "g_e", "Fator g do elétron", "", "RMN e magnetismo", "electron g factor", None),
]


def tabela():
    linhas = {}
    for linha in _codata.txt2022.split("\n"):
        if linha[:60].strip() and not linha.startswith(" "):
            linhas[linha[:60].strip()] = (linha[60:85].replace(" ", ""), linha[85:110].replace(" ", ""), linha[110:].strip())
    return linhas


def main():
    nist = tabela()
    saida = []
    for codigo, simbolo, nome, unidade, grupo, chave, exato in LISTA:
        incerteza = ""
        if exato is not None:
            valor = str(exato.normalize())
            if len(exato.normalize().as_tuple().digits) > 25:
                valor = str(+exato.quantize(D(1).scaleb(exato.adjusted() - 24)))
            if chave:  # a conta feita aqui tem de começar pelos algarismos publicados
                publicado = nist[chave][0].replace("...", "")
                assert nist[chave][1] == "(exact)", chave
                passo = D(1).scaleb(D(publicado).as_tuple().exponent)
                assert abs(exato - D(publicado)) < passo, (chave, exato, publicado)
        else:
            valor, incerteza, _ = nist[chave]
            assert "..." not in valor and incerteza != "(exact)", chave
        saida.append({"codigo": codigo, "simbolo": simbolo, "nome": nome, "valor": valor.replace("E", "e").replace("e+", "e"),
                      "incerteza": incerteza, "unidade": unidade, "grupo": grupo,
                      "algarismos": None if exato is not None else len(D(valor).as_tuple().digits)})
    texto = ("// CODATA 2022 (NIST, https://physics.nist.gov/constants). Gerado por ferramentas/gerar-constantes.py. Não edite aqui.\n"
             "// incerteza vazia: valor exato, por definição. algarismos: quantos são conhecidos; null quando é exato.\n"
             "// Os códigos são permanentes: quem decorou \\01 não pode achar outra constante ali.\n"
             "const DADOS_CONSTANTES = " + json.dumps(saida, ensure_ascii=False, indent=1) + ";\n")
    destino = pathlib.Path(__file__).resolve().parent.parent / "js" / "dados-constantes.js"
    destino.write_text(texto, encoding="utf-8", newline="\n")
    print(len(saida), "constantes")


main()
