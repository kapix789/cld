# Kratka

Zadania na kolokwia z algebry liniowej, fizyki i systemów operacyjnych. Kratka losuje zadanie, sprawdza odpowiedź i pokazuje rozwiązanie krok po kroku, tak jak rozpisuje się je na kartce w kratkę.

**https://kapix789.github.io/cld/kratka/**

Działa w przeglądarce, na komputerze i na telefonie. Nie trzeba się logować, nic nie jest wysyłane na serwer, a postęp zapisuje się w przeglądarce. Przełącznik PL / EN zmienia język wszystkiego, łącznie z rozwiązaniami, a przycisk w nagłówku pozwala przełączać jasny i ciemny motyw.

![Rozwiązanie układu równań krok po kroku: zerowanie elementu pod jedynką](docs/algebra-krok-po-kroku.png)

## Co można poćwiczyć

### Algebra liniowa

43 typy zadań: działania na macierzach, macierz odwrotna, równania macierzowe (wzór na *X* i liczby), układy równań (Gauss, metoda macierzowa, z parametrem, 4×4 „jeśli to możliwe” jak na kolokwium), wyznaczniki (2×2, Sarrus, Laplace, własności, równanie z wyznacznikiem), wzory Cramera (2×2, 3×3, tylko jedna niewiadoma, 4×4 tylko x₄), wyznacznik 4×4 bez zer (najpierw robimy zera odejmowaniem wierszy), rząd oraz cały dział **Przestrzenie wektorowe** (podprzestrzenie wektorowe, kombinacja liniowa, liniowa niezależność, zależność z parametrem *p*, sprawdzanie bazy, wymiar podprzestrzeni z powłoki i z równań, współrzędne w bazie, macierz przejścia między bazami, iloczyn skalarny, długość i ortogonalność, jądro i obraz macierzy, ortogonalizacja Grama–Schmidta oraz wartości i wektory własne 2×2). Wyznaczniki 3×3 w rozwiązaniach liczą się rozwinięciem Laplace’a, metodą Sarrusa albo w trybie Mix (Laplace, gdy linia ma już dwa zera; jedynka w rogu i zera pod nią, gdy jest jakaś jedynka; w innym wypadku Sarrus), do wyboru przy zadaniu i w odtwarzaczu. Wyznacznik 4×4 liczy się jednym sposobem: jedynka w lewym górnym rogu (zamiana wierszy albo kolumn, w razie potrzeby jedno odejmowanie, które ją robi), zera pod nią i w pierwszym wierszu, czyli postać 1 0 0 0, i zostaje jeden wyznacznik 3×3. Przy Laplace’ie wyznacznik 4×4 schodzi do 3×3 i dalej do 2×2, a każdy składnik jest zapisany jako (−1)<sup>i+j</sup> · a · [(−1)<sup>k+l</sup> · b · det 2×2 + …].

- Wszystko liczy się na ułamkach zwykłych, bez zaokrągleń.
- W metodzie Sarrusa rozwiązania pokazują wizualny schemat z dopisanymi dwiema kolumnami po prawej, zaznaczonymi przekątnymi `↘ (+)` i `↙ (−)` oraz rozbiciem na sumę z plusem minus sumę z minusem.
- Zakładka **Wykład** (PL/EN) tłumaczy materiał od zera prostym językiem (słowniczek pojęć: wektor, skalar, ℝ, ℤ, zamkniętość; 7 rozdziałów z przykładami, animacjami krok po kroku i skrótami do ćwiczeń).
- Eliminacja idzie bez ułamków, tak jak na kartce: jedynka powstaje z kombinacji wierszy, a dzieli się dopiero na końcu. Można to wyłączyć.
- Przy układzie nieoznaczonym sprawdzane jest rozwiązanie ogólne, z dowolnie wybranymi parametrami.
- Narzędzia: rozwiązanie własnego układu, wzór na *X* z dowolnego równania i **Znajdź błąd**, czyli sprawdzenie kroków eliminacji przepisanych z zeszytu ze wskazaniem złej liczby.

### Systemy operacyjne

Polecenia wpisuje się jak w terminalu. Kratka wykonuje je na symulowanym Ubuntu i sprawdza efekt, więc przechodzi każde poprawne rozwiązanie, nie tylko jedno wzorcowe.

- Użytkownicy i grupy (`useradd`, `usermod -aG`, `gpasswd`), prawa (`chmod`, `chgrp`), ACL (`setfacl`, `getfacl`, maska, ACL domyślne), `grep` na pliku `miasta.txt` i zapora UFW.
- Pytania testowe i „dokończ polecenie”: netplan, SSH (port, klucze), wyrażenia regularne, odczytywanie `ls -l` i `getfacl`.
- Po sprawdzeniu widać zapis terminala i polecenie, którym sprawdza się wynik (`id`, `ls -ld`, `getfacl`, `ufw status`).
- Osobny terminal do swobodnych ćwiczeń.

![Zadanie z maską ACL: wpisane polecenia i wynik getfacl](docs/so-acl.png)

### Fizyka

12 typów zadań z mechaniki: hamowanie, prędkość i przyspieszenie z wektora położenia (pochodne), rzut ukośny, niejednostajny ruch po okręgu, siła dośrodkowa, rozbieg samolotu, przeliczanie jednostek, środek masy, zasada zachowania energii, moc, energia ruchu obrotowego, okres obiegu po orbicie.

- Wynik sprawdzany jest z tolerancją, a przy pomyłce o 10ⁿ albo o 3,6 (km/h zamiast m/s) pojawia się podpowiedź.
- *g* = 9,81 albo 10 m/s², do wyboru nad zadaniem.
- Rozwiązania krok po kroku z rysunkiem, np. tor rzutu albo wektory na okręgu.

![Rzut ukośny z rysunkiem toru](docs/fizyka-rzut.png)

### Zeszyt i brudnopis

**Zeszyt** to osobna część, zawsze na początku listy przedmiotów: kartka w kratkę wspólna dla wszystkich przedmiotów. Pisze się na niej z klawiatury albo palcem, rysikiem czy myszą (tryb **Pióro**: cztery kolory, trzy grubości, zakreślacz, proste linie z klawiszem `Shift`, gumka z dokładnym wykrywaniem odcinków, narzędzie **Lasso** do zaznaczania, przesuwania i duplikowania kresek oraz skróty klawiszowe `1`–`4`, `H`, `E`, `L`, `P`, `[`/`]`, `Ctrl+D`, `Del`). Stron może być dowolnie wiele (z szybką listą stron, zmianą nazw i duplikowaniem), a wszystko zapisuje się w przeglądarce.

- Z klawiatury każda linia liczy się od razu, a wynik staje na jej końcu: `1/2 + 1/3` daje `= 5/6 ≈ 0,8333`, `ans` przechowuje wynik z poprzedniej linii, a `v0 = 72/3,6` tworzy zmienną do następnych linii (`v0^2/(2a)`, `2v0`).
- Macierze i wektory: `A = [2 1; 5 3]` albo każdy wiersz w osobnej linii (`A = [2 1`, a pod spodem `5 3]`), też krócej: `A[2 1; 5 3]`, oraz macierze rozszerzone z kreską `|`, np. `M = [3 -6 -1 | -34; -1 4 6 | 42; 1 -3 -3 | -26]`. Potem `det(A)`, `A^-1`, `A^T`, `rz(A)`, `rref(M)`, `solve(M)` / `solve(A, b)`, `tr(A)`, `A*B`, a dla wektorów `dot(u, v)`, `norm(u)`, `cross(u, v)`, `proj(u, v)` i `angle(u, v)`. Do tego sprawdzanie kroków Gaussa w kolejnej linii przez `-> [...]` (lub `→ [...]`), `sin(30°)`, `√2`, `log2`, liczby `0b1011`, `0x1F` i ułamki w innych systemach (`0b0.101`, `bin(5,75)`) oraz jednostka na końcu linii (`a = 4 m/s²`).
- Po znaku równości można wpisać własny wynik. `2/3 + 1/4 = 11/12` dostaje odpowiedź „zgadza się”, a przy złym wyniku widać, ile wychodzi naprawdę.
- Wyniki da się wyłączyć (przycisk z okiem), kiedy chcesz liczyć sam. Wtedy wynik konkretnej linii pokazuje przycisk **Wynik**, a sprawdzenie „= swój wynik” mówi tylko, czy się zgadza.
- **Rozpisz** (`Ctrl+Enter`) pokazuje rachunek linii (albo zaznaczonego fragmentu) krok po kroku w tym samym odtwarzaczu co rozwiązania zadań: kolejność działań, wspólny mianownik i skracanie, potęgi i pierwiastki, zamianę systemów liczbowych, działania na wektorach, a przy macierzach wyznacznik (Sarrus, dla 4×4 rozwinięcie Laplace’a), odwrotność, mnożenie, transpozycję, rząd, postać zredukowaną `rref`, rozwiązywanie układów `solve(...)` i porównanie kroku Gaussa `-> [...]`.
- Pismo piórem zeszyt czyta sam: cyfry, znaki `+ − · × : / ( ) =`, litery `A`, `B`, `C`, ułamki piętrowe, potęgi i macierze w wysokich nawiasach (także rozszerzone z pionową kreską `|`), więc `A = [...]`, a pod spodem `A·4 =` liczy się jak z klawiatury. Obok linii pojawia się odczyt i wynik albo „zgadza się”. Stuknięcie w odczyt pozwala go poprawić, rozpisać, przepisać do tekstu albo odsłonić wynik, a zeszyt zapamiętuje poprawione znaki, więc z czasem lepiej czyta twoje pismo. Inne litery i nazwy zmiennych czyta tylko klawiatura.
- Przy każdym zadaniu i na sprawdzianie przycisk **Brudnopis** otwiera ten sam zeszyt obok zadania (automatycznie wpisując dane, macierze i wektory z bieżącego zadania). W trybie pełnoekranowym dostępny jest rozwijany podgląd **Treść zadania**. Na telefonie brudnopis zajmuje cały ekran, a treść zadania jest u góry.

![Brudnopis obok zadania: wyznacznik metodą Sarrusa policzony w zeszycie i sprawdzony](docs/zeszyt-brudnopis.png)

<img src="docs/zeszyt-pismo.png" width="300" alt="Działania pisane palcem na telefonie z odczytem i wynikiem obok">

## Jak się z tego korzysta

1. Wybierz przedmiot u góry i temat z listy po lewej (na telefonie z rozwijanej listy).
2. Rozwiąż zadanie na kartce, wpisz wynik i kliknij **Sprawdź**.
3. Jeśli nie wychodzi: **Podpowiedź**, **Rozwiązanie** albo **Krok po kroku**. Ten ostatni odtwarza rozwiązanie na kratce, krok za krokiem, z zaznaczonymi wierszami, rysunkiem albo terminalem.
4. **Sprawdzian** losuje 5–10 zadań z wybranych działów, z limitem czasu albo bez, i na końcu wystawia ocenę od 2,0 do 5,0.
5. **Postęp** pokazuje wyniki 10 ostatnich prób z każdego tematu. **Powtórka** częściej losuje tematy, które idą słabo.
6. **Ściąga** (w fizyce **Wzory**) zbiera definicje, twierdzenia, przepisy i najczęstsze błędy.
7. **Zeszyt** (pierwszy na liście przedmiotów) to kartka na własne rachunki i notatki. Przy zadaniu otwiera się jako **Brudnopis**.

<img src="docs/telefon-terminal.png" width="300" alt="Terminal na telefonie w ciemnym motywie">

## Dla programisty

Kratka to jedna strona HTML składana z plików w `src/`. Nie ma frameworków ani zależności, potrzebne są tylko Python 3 (do budowania) i Node 18+ (do testów).

```
src/
  core.js        język, rejestr przedmiotów (addSubject) i rodzajów odpowiedzi (KINDS)
  engine.js      matematyka: ułamki, macierze, eliminacja Gaussa, równania, klatki animacji
  calc.js        kalkulator zeszytu: linia tekstu → wynik (ułamki, macierze, zmienne, jednostki)
  steps.js       „Rozpisz”: linia zeszytu krok po kroku jako klatki odtwarzacza
  hw.js          czytanie pisma: podział kresek na linie i znaki, ułamki, potęgi, sieć splotowa
  hw-model.js    wagi tej sieci (generuje tools/hw_train.py, nie edytować ręcznie)
  app.js         wspólny interfejs: nawigacja, ćwiczenia, sprawdzian, postęp, odtwarzacz
  notebook.js    zeszyt i brudnopis: kartka, pióro, strony, cofanie, odczyty pisma, zapis w przeglądarce
  page.html      szkielet strony
  style.css      wygląd (jasny i ciemny motyw)
  algebra/       topics.js (tematy), tools.js i page.html (narzędzia, ściąga)
  fizyka/        topics.js (tematy, rysunki, odpowiedź z tolerancją), page.html (wzory)
  so/            linux.js (symulator Ubuntu), topics.js, tools.js i page.html (terminal, ściąga)
build.py         składa src/ w index.html
tools/           hw_train.py: trening sieci do czytania pisma (numpy)
tests/           testy każdego przedmiotu, kalkulatora i czytania pisma, bez przeglądarki
```

```sh
python3 build.py                  # po każdej zmianie w src/
node tests/algebra.test.js        # losuje zadania z każdego tematu i sprawdza je
node tests/fizyka.test.js
node tests/so.test.js
node tests/calc.test.js           # kalkulator zeszytu i rozpisywanie, m.in. losowe macierze porównane z silnikiem algebry
node tests/hw.test.js             # czytanie pisma na kreskach „pisanych ręką”
```

Sieć do czytania pisma uczy się na 10 000 cyframi MNIST (paczka npm `mnist`, licencja MIT) i na wygenerowanych znakach działań. Żeby ją wytrenować od nowa (kilka minut na procesorze, potrzebny numpy):

```sh
npm pack mnist@1.1.0 && tar xzf mnist-1.1.0.tgz
python3 tools/hw_train.py package/src/digits   # zapisuje src/hw-model.js
```

### Nowy temat

Temat to jeden obiekt w tablicy tematów przedmiotu (np. `TOPICS` w `src/algebra/topics.js`). Ćwiczenia, sprawdzian, postęp i powtórka biorą go stamtąd sami.

```js
{ id: 'slad', sec: 'Działania', name: 'Ślad macierzy', en: 'Trace of a matrix', gen: () => {
    const A = M.make(3, 3, () => F(rnd(-5, 9)));            // losowa macierz 3×3 (ułamki Fr)
    const tr = A.reduce((s, r, i) => s.add(r[i]), F(0));   // suma przekątnej
    return {
      q: $t('Oblicz ślad macierzy <i>A</i>', 'Compute the trace of <i>A</i>'),
      body: givenH([['A', A]]),
      ans: { kind: 'num', v: tr, lab: 'tr <i>A</i>' },
      sol: $t('<p>Ślad to suma liczb na przekątnej.</p>', '<p>The trace is the sum of the diagonal.</p>'),
      hint: $t('Dodaj liczby na przekątnej.', 'Add up the diagonal.'),
      // fr: () => [...]  klatki „krok po kroku”
    };
}},
```

`id` musi być stałe, bo pod nim zapisuje się postęp. Teksty pisze się w obu językach przez `$t('po polsku', 'in English')`, a w plikach HTML jako `⟪po polsku⫽in English⟫`. Gotowe rodzaje odpowiedzi to `mat`, `num`, `formula`, `sys`, `param` (algebra), `qty` (liczba z jednostką i tolerancją), `cmd` (polecenia sprawdzane w symulatorze), `choice` i `fill`. Nowy rodzaj dopisuje się do `KINDS` (`html`, `check`, `show`, `inp`, `fields`).

Klatka odtwarzacza to `{sec, t, x, S, B, J, C, U}`: dział, tytuł, opis, dowolny HTML, plansze z macierzami (`bd(...)`), znaki między nimi, linie rachunku i zmiany w czasie.

### Nowy przedmiot

1. Folder `src/<id>/` z plikiem `topics.js`, który na końcu wywołuje `addSubject({ id, name, en, topics, secEn, prKey, sheet, tools })` (`prKey` to klucz zapisu postępu, `sheet` nazwa ściągi, `tools` dodatkowe widoki, opcjonalnie `start` i `opts`).
2. Opcjonalnie `page.html` ze ściągą (`<section data-view="sciaga" data-subj="<id>">`) i widokami narzędzi oraz `tools.js` z ich kodem.
3. `<id>` na listę `SUBJECTS` w `build.py` i w `tests/load.js`, test w `tests/<id>.test.js`.

Przedmiot od razu dostaje swoją zakładkę, ćwiczenia, sprawdzian, postęp i adresy w rodzaju `#<id>-cwiczenia`.

## English

Kratka is a practice tool for university exams in linear algebra, physics and operating systems. It generates tasks, checks your answers and replays the solution step by step on squared paper. The operating systems part runs your shell commands on a simulated Ubuntu and checks the result. Use the PL / EN switch in the header to change the language of everything, including the solutions.

There is also a notebook, first in the subject list: squared paper you can type on, where every line is calculated as you go (fractions, matrices, variables, units, and a check of your own result after an equals sign), or write on with a finger, a stylus or the mouse. Handwritten digits and operation signs are read and checked too, and Explain works any line out step by step. Results can be hidden when you want to do the working yourself. Next to every task and in the test the notebook opens as a scratch pad.
