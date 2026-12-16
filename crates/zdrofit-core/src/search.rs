use std::ops::Range;

fn fold(c: char) -> char {
    match c.to_lowercase().next().unwrap_or(c) {
        'ą' => 'a',
        'ć' => 'c',
        'ę' => 'e',
        'ł' => 'l',
        'ń' => 'n',
        'ó' => 'o',
        'ś' => 's',
        'ź' | 'ż' => 'z',
        other => other,
    }
}

fn folded(value: &str) -> Vec<char> {
    value.chars().map(fold).collect()
}

pub struct Query {
    terms: Vec<Vec<char>>,
}

impl Query {
    pub fn new(query: &str) -> Self {
        Self {
            terms: query.split_whitespace().map(folded).collect(),
        }
    }

    pub fn is_empty(&self) -> bool {
        self.terms.is_empty()
    }

    pub fn matches(&self, fields: &[&str]) -> bool {
        let fields: Vec<Vec<char>> = fields.iter().map(|f| folded(f)).collect();
        self.terms
            .iter()
            .all(|term| fields.iter().any(|field| find(field, term, 0).is_some()))
    }

    pub fn highlight(&self, value: &str) -> Vec<(String, bool)> {
        let chars: Vec<char> = value.chars().collect();
        let haystack = folded(value);
        let mut marked = vec![false; chars.len()];
        for term in &self.terms {
            let mut from = 0;
            while let Some(range) = find(&haystack, term, from) {
                from = range.end;
                marked[range].iter_mut().for_each(|m| *m = true);
            }
        }
        let mut segments: Vec<(String, bool)> = Vec::new();
        for (c, mark) in chars.into_iter().zip(marked) {
            match segments.last_mut() {
                Some((text, m)) if *m == mark => text.push(c),
                _ => segments.push((c.to_string(), mark)),
            }
        }
        segments
    }
}

fn find(haystack: &[char], needle: &[char], from: usize) -> Option<Range<usize>> {
    if needle.is_empty() || needle.len() > haystack.len() {
        return None;
    }
    (from..=haystack.len() - needle.len())
        .find(|&i| haystack[i..i + needle.len()] == *needle)
        .map(|i| i..i + needle.len())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn matches_every_term_without_polish_diacritics() {
        let query = Query::new("lodz  pilsud");
        assert!(query.matches(&["Zdrofit Łódź Manufaktura", "Piłsudskiego 15", "Łódź"]));
        assert!(!query.matches(&["Zdrofit Łódź Manufaktura", "Karskiego 5", "Łódź"]));
    }

    #[test]
    fn highlight_keeps_original_text_and_marks_every_hit() {
        let segments = Query::new("kow").highlight("Kraków Kowale");
        assert_eq!(
            segments,
            vec![
                ("Kra".to_string(), false),
                ("ków".to_string(), true),
                (" ".to_string(), false),
                ("Kow".to_string(), true),
                ("ale".to_string(), false),
            ]
        );
    }
}
