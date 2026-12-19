import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CarouselProdutoComponent } from './carousel-produto.component';

describe('CarouselProdutoComponent', () => {
  let component: CarouselProdutoComponent;
  let fixture: ComponentFixture<CarouselProdutoComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CarouselProdutoComponent]
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(CarouselProdutoComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('produtos', []);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
