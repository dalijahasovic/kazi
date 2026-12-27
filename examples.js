// examples.js - ready programs that open with one click.
const EXAMPLES = {
  "Pahulja": `# Pahulja: funkcija koja poziva samu sebe
funkcija ivica(duž, nivo)
  ako nivo = 0
    napred duž
  inače
    ivica(duž / 3, nivo - 1)
    levo 60
    ivica(duž / 3, nivo - 1)
    desno 120
    ivica(duž / 3, nivo - 1)
    levo 60
    ivica(duž / 3, nivo - 1)
  kraj
kraj

podigni
idi -225, 130
spusti
okreni 90
debljina 2
boja "plava"

ponovi 3 puta
  ivica(450, 4)
  desno 120
kraj
kaži "Gotova pahulja!"`,

  "Duga": `# Promeni 119 u neki drugi broj i pokreni ponovo
neka nijansa = 0
debljina 2

za broj od 1 do 180
  boja nijansa
  napred broj * 2.2
  desno 119
  nijansa = nijansa + 2
kraj`,

  "Drvo": `# Svaki put izraste drugačije
funkcija grana(duž)
  ako duž < 12
    boja "zelena"
    debljina 4
    krug 2
    vrati
  kraj
  boja "braon"
  debljina duž / 9
  napred duž
  neka ugao = slučajno(16, 34)
  levo ugao
  grana(duž * 0.76)
  desno ugao * 2
  grana(duž * 0.76)
  levo ugao
  podigni
  nazad duž
  spusti
kraj

podigni
idi 0, -260
spusti
grana(112)`,

  "Pogodi broj": `# Igra: računar zamisli broj, a ti pogađaš
neka tajna = slučajno(1, 100)
neka pokušaji = 0
neka pogodak = 0
kaži "Zamislio sam broj od 1 do 100."

dok pogodak nije tajna
  pogodak = broj(pitaj("Koji je broj?"))
  pokušaji = pokušaji + 1
  ako pogodak < tajna
    kaži "Veći je."
  inače ako pogodak > tajna
    kaži "Manji je."
  kraj
kraj
kaži "Tačno! Broj pokušaja: " + pokušaji`,

  "Prosek": `# Prosek ocena iz liste
neka ocene = [8, 9, 10, 7, 9]
neka zbir = 0

za svaku ocena iz ocene
  zbir = zbir + ocena
kraj

neka prosek = zbir / dužina(ocene)
kaži "Prosek je " + prosek

ako prosek >= 8.5
  kaži "Odlično!"
inače
  kaži "Može i bolje."
kraj`,

  "Prosti brojevi": `# Broj je prost ako ga ne deli nijedan manji
funkcija prost(n)
  za delilac od 2 do koren(n)
    ako n % delilac = 0
      vrati netačno
    kraj
  kraj
  vrati tačno
kraj

kaži 2
za broj od 3 do 50 korak 2
  ako prost(broj)
    kaži broj
  kraj
kraj`,
};
